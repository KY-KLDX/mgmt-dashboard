import { AS_OF, addDays, daysBetween, daysFromAsOf } from '../../data/asOf';
import { ALLOCATIONS } from '../../data/allocations';
import { INVESTORS, SUBSCRIPTIONS } from '../../data/investors';
import type { Thresholds } from '../../data/thresholds';
import { INVESTOR_CLASSES, type Tranche } from '../../data/types';
import { paymentSchedule } from './fees';
import { allTrancheStats, trancheById, type TrancheStats } from './finance';

/** Investors holding an allocated subscription in the tranche. */
export const allocatedInvestors = (trancheId: string) =>
  [...new Set(SUBSCRIPTIONS.filter((s) => s.trancheId === trancheId && s.status === 'Allocated').map((s) => s.investorId))];

// ---- Subscription progress (operations view) ---------------------------------------------

export interface ProgressRow extends TrancheStats {
  section: 'Current' | 'Upcoming' | 'Recently closed';
  raised: number;
  /** Average raised per day since opening (live tranches only). */
  dailyPace: number | null;
  /** Straight-line estimate of the amount raised by close: raised + daily pace × days left (live tranches only). */
  projectedAtClose: number | null;
  /** Executive verdict for live tranches, from the estimate at close. */
  verdict: 'Filled' | 'On pace' | 'Close call' | 'At risk' | null;
}

function verdictFor(s: TrancheStats, raised: number, projected: number): NonNullable<ProgressRow['verdict']> {
  const target = s.tranche.target;
  if (raised >= target) return 'Filled';
  if (s.risk === 'Critical') return 'At risk';
  const share = projected / target;
  return share >= 1 ? 'On pace' : share >= 0.8 ? 'Close call' : 'At risk';
}

export function subscriptionProgress(th: Thresholds, closedLimit = 4): ProgressRow[] {
  const stats = allTrancheStats(th);
  const row = (s: TrancheStats, section: ProgressRow['section']): ProgressRow => {
    const raised = s.indicative || s.tranche.stage === 'Upcoming' ? s.pending : s.successful;
    const daysOpen = Math.max(1, daysBetween(s.tranche.openDate, AS_OF < s.tranche.closeDate ? AS_OF : s.tranche.closeDate));
    if (section !== 'Current') return { ...s, section, raised, dailyPace: null, projectedAtClose: null, verdict: null };
    const dailyPace = Math.round(raised / daysOpen);
    const projectedAtClose = raised + dailyPace * Math.max(0, daysFromAsOf(s.tranche.closeDate));
    return { ...s, section, raised, dailyPace, projectedAtClose, verdict: verdictFor(s, raised, projectedAtClose) };
  };
  const byClose = (a: TrancheStats, b: TrancheStats) => a.tranche.closeDate.localeCompare(b.tranche.closeDate);
  return [
    ...stats.filter((s) => s.tranche.stage === 'Open' || s.tranche.stage === 'Fully Subscribed').sort(byClose).map((s) => row(s, 'Current')),
    ...stats.filter((s) => s.tranche.stage === 'Upcoming').sort(byClose).map((s) => row(s, 'Upcoming')),
    ...stats.filter((s) => ['Closed', 'Issued / Settled'].includes(s.tranche.stage)).sort((a, b) => -byClose(a, b)).slice(0, closedLimit).map((s) => row(s, 'Recently closed')),
  ];
}

// ---- Allocation & minting tracker --------------------------------------------------------

export type StepState = 'done' | 'in progress' | 'blocked' | 'not started';

export interface AllocationRow {
  tranche: Tranche;
  investors: number;
  allocated: number;
  steps: { confirm: StepState; mint: StepState; allocate: StepState; release: StepState };
  confirmedOn: string | null;
  mintedOn: string | null;
  allocatedOn: string | null;
  releasedOn: string | null;
  releaseDue: string;
  blocker: string | null;
}

export function allocationTracker(): AllocationRow[] {
  return ALLOCATIONS.map((a) => {
    const tranche = trancheById(a.trancheId)!;
    const investors = allocatedInvestors(a.trancheId).length;
    const allocated = a.allocatedOn ? investors : a.mintedOn ? investors - a.allocatedPending : 0;
    // A step is blocked only when it cannot start; partial progress with a note stays 'in progress'.
    const blockedAt = a.blocker && !a.releasedOn && a.confirmedOn && !a.mintedOn ? 'mint' : null;
    const state = (done: boolean, started: boolean, key: string): StepState =>
      done ? 'done' : blockedAt === key ? 'blocked' : started ? 'in progress' : 'not started';
    return {
      tranche, investors, allocated,
      steps: {
        confirm: state(!!a.confirmedOn, true, 'confirm'),
        mint: state(!!a.mintedOn, !!a.confirmedOn, 'mint'),
        allocate: state(!!a.allocatedOn, !!a.mintedOn, 'allocate'),
        release: state(!!a.releasedOn, !!a.allocatedOn, 'release'),
      },
      confirmedOn: a.confirmedOn, mintedOn: a.mintedOn, allocatedOn: a.allocatedOn, releasedOn: a.releasedOn,
      releaseDue: tranche.issueDate,
      blocker: a.blocker,
    };
  });
}

// ---- Tranche lifecycle (merged subscription + post-close table) ----------------------------

/** The process after close, in order. Release of funds to the issuer is a Finance step (see Finance). */
export const LIFECYCLE = ['Cap allocation', 'Mint tokens', 'Allocate tokens', 'Notify investors', 'Profit payments', 'Redeemed'] as const;
export type LifecycleStep = (typeof LIFECYCLE)[number];

export interface LifecycleItem { step: LifecycleStep; state: StepState; date: string | null; detail: string | null }

export interface LifecycleRow {
  stats: TrancheStats;
  /** Current = open or fully subscribed · Upcoming = not open yet · Active = closed, not yet fully paid out and redeemed · Redeemed. */
  group: 'Current' | 'Upcoming' | 'Active' | 'Redeemed';
  items: LifecycleItem[];
  /** First step not done, or null before close and after redemption. */
  current: LifecycleItem | null;
  done: number;
  blocker: string | null;
}

const isLive = (t: Tranche) => t.stage === 'Open' || t.stage === 'Fully Subscribed';

export function trancheLifecycle(th: Thresholds): LifecycleRow[] {
  const alloc = new Map(allocationTracker().map((a) => [a.tranche.id, a]));
  return allTrancheStats(th).map((s) => {
    const t = s.tranche;
    const group: LifecycleRow['group'] = t.stage === 'Upcoming' ? 'Upcoming' : isLive(t) ? 'Current' : t.maturityDate < AS_OF ? 'Redeemed' : 'Active';
    if (group === 'Upcoming' || group === 'Current') {
      return { stats: s, group, items: LIFECYCLE.map((step) => ({ step, state: 'not started' as StepState, date: null, detail: null })), current: null, done: 0, blocker: null };
    }
    const a = alloc.get(t.id);
    // Older tranches without a tracker record completed the token steps by the issue date.
    const conf = a ? a.steps.confirm : 'done';
    const mint = a ? a.steps.mint : 'done';
    const allocate = a ? a.steps.allocate : 'done';
    const pays = paymentSchedule(s);
    const paid = pays.filter((p) => p.due < AS_OF).length;
    const redeemed = t.maturityDate < AS_OF;
    const items: LifecycleItem[] = [
      { step: 'Cap allocation', state: conf, date: a?.confirmedOn ?? addDays(t.closeDate, 1), detail: `${allocatedInvestors(t.id).length} successful investors` },
      { step: 'Mint tokens', state: mint, date: a ? a.mintedOn : addDays(t.closeDate, 2), detail: mint === 'blocked' ? 'On hold' : null },
      { step: 'Allocate tokens', state: allocate, date: a ? a.allocatedOn : addDays(t.closeDate, 3), detail: a && allocate === 'in progress' ? `${a.allocated}/${a.investors} wallets done` : null },
      { step: 'Notify investors', state: allocate === 'done' ? 'done' : allocate === 'in progress' ? 'in progress' : 'not started', date: a ? a.allocatedOn : addDays(t.closeDate, 3), detail: null },
      { step: 'Profit payments', state: allocate !== 'done' ? 'not started' : paid === pays.length ? 'done' : 'in progress', date: pays[Math.min(paid, pays.length - 1)]?.due ?? null,
        detail: `${paid} of ${pays.length} paid${paid < pays.length ? ` · next ${pays[paid].due}` : ''}` },
      { step: 'Redeemed', state: redeemed ? 'done' : 'not started', date: t.maturityDate, detail: null },
    ];
    const current = items.find((i) => i.state !== 'done') ?? null;
    return { stats: s, group, items, current, done: items.filter((i) => i.state === 'done').length, blocker: a?.blocker && current && current.step !== 'Profit payments' ? a.blocker : null };
  });
}

// ---- Holders by investor classification (tranche drawer) ----------------------------------

export function holdersByClass(trancheId: string) {
  const byId = new Map(INVESTORS.map((i) => [i.id, i]));
  const subs = SUBSCRIPTIONS.filter((x) => x.trancheId === trancheId && x.status === 'Allocated');
  return INVESTOR_CLASSES.map((c) => {
    const xs = subs.filter((x) => byId.get(x.investorId)!.classification === c);
    return { cls: c, investors: new Set(xs.map((x) => x.investorId)).size, amount: xs.reduce((a, x) => a + x.amount, 0) };
  });
}
