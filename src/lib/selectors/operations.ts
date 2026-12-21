import { AS_OF, addDays, daysBetween, daysFromAsOf } from '../../data/asOf';
import { ALLOCATIONS } from '../../data/allocations';
import { INVESTORS, SUBSCRIPTIONS } from '../../data/investors';
import { TRANCHES } from '../../data/tranches';
import type { Thresholds } from '../../data/thresholds';
import { INVESTOR_CLASSES, type Tranche } from '../../data/types';
import { paymentSchedule, stepState, workflow, type Entry } from './fees';
import { holdersOf } from './holdings';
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

/** Current holders by class: allocations plus secondary trades up to the reporting date. */
export function holdersByClass(trancheId: string) {
  const byId = new Map(INVESTORS.map((i) => [i.id, i]));
  const held = [...holdersOf(trancheId)];
  return INVESTOR_CLASSES.map((c) => {
    const xs = held.filter(([id]) => byId.get(id)!.classification === c);
    return { cls: c, investors: xs.length, amount: xs.reduce((a, [, h]) => a + h, 0) };
  });
}

// ---- Upcoming payments to investors (shared by Investor Operations and Finance) ------------

export interface UpcomingPayment {
  key: string; trancheId: string; due: string; days: number; type: string; amount: number;
  /** Issuer money received so far for this payment. */
  received: number; issuerDone: boolean;
  status: 'Overdue' | 'Short' | 'Funded' | 'Not yet';
}

/**
 * Profit and principal payments to investors that are not yet paid out, due within `days` of the reporting
 * date, plus anything overdue. One row per payment date per tranche. `records` are in-browser recorded
 * entries (Finance page) keyed by step key; they reset on reload.
 */
export function upcomingPayments(th: Thresholds, days: number, records: Record<string, Entry[]> = {}): UpcomingPayment[] {
  const released = new Map(allocationTracker().map((r) => [r.tranche.id, r.releasedOn]));
  const out: UpcomingPayment[] = [];
  for (const s of allTrancheStats(th)) {
    const steps = workflow(s, released.get(s.tranche.id) ?? null).map((st) => stepState(st, records[st.key]));
    for (const inv of steps.filter((x) => x.step.kind === 'investors' && !x.done)) {
      const d = daysFromAsOf(inv.step.due);
      if (d > days) continue;
      const iss = steps.find((x) => x.step.kind === 'issuer' && x.step.due === inv.step.due)!;
      const amount = inv.step.amount ?? 0;
      const received = iss.done ? amount : iss.received;
      out.push({
        key: inv.step.key, trancheId: s.tranche.id, due: inv.step.due, days: d,
        type: inv.step.label.includes('principal') ? 'Principal + profit' : 'Profit', amount, received, issuerDone: iss.done,
        status: d < 0 ? 'Overdue' : iss.done ? 'Funded' : received > 0 ? 'Short' : 'Not yet',
      });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || b.amount - a.amount);
}

// ---- Who invests: investor classes per issuer and tranche (Issuers page) ------------------

export const WHO_CLASSES = ['Sophisticated', 'Retail', 'Angel'] as const;
export interface ClassSplit { amount: number[]; investors: number[] }
export interface WhoTranche extends ClassSplit { trancheId: string; name: string }
export interface WhoIssuer extends ClassSplit { issuerId: string; tranches: WhoTranche[]; totalAmount: number; totalInvestors: number }

/** Whole-number percentages that always add up to 100 (largest remainder). Zero total → all zero. */
export function sharesOf(values: number[]): number[] {
  const t = values.reduce((a, b) => a + b, 0);
  if (!t) return values.map(() => 0);
  const raw = values.map((v) => (v / t) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  raw.map((v, i) => [v - out[i], i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}

/** Share of investors (people) who are not Sophisticated, 0–100. Used to sort Who invests. */
export function nonSophisticatedShare(x: ClassSplit): number {
  const s = sharesOf(x.investors);
  return s[1] + s[2];
}

/**
 * Who subscribed, by investor class: allocated plus pending subscriptions (primary market), per tranche and
 * per issuer. Issuer investor counts are unique (one investor can hold several of the issuer's tranches).
 * Counts and amounts only; no investor IDs leave this selector.
 */
export function whoInvests(): WhoIssuer[] {
  const cls = new Map(INVESTORS.map((i) => [i.id, i.classification]));
  const subs = SUBSCRIPTIONS.filter((s) => s.status === 'Allocated' || s.status === 'Pending');
  const split = (xs: typeof subs): ClassSplit => ({
    amount: WHO_CLASSES.map((c) => xs.filter((x) => cls.get(x.investorId) === c).reduce((a, x) => a + x.amount, 0)),
    investors: WHO_CLASSES.map((c) => new Set(xs.filter((x) => cls.get(x.investorId) === c).map((x) => x.investorId)).size),
  });
  const byIssuer = new Map<string, Tranche[]>();
  for (const t of TRANCHES_SORTED()) { if (!subs.some((s) => s.trancheId === t.id)) continue; byIssuer.set(t.issuerId, [...(byIssuer.get(t.issuerId) ?? []), t]); }
  return [...byIssuer].map(([issuerId, ts]) => {
    const xs = subs.filter((s) => ts.some((t) => t.id === s.trancheId));
    const all = split(xs);
    return {
      issuerId, ...all,
      totalAmount: all.amount.reduce((a, b) => a + b, 0),
      totalInvestors: new Set(xs.map((x) => x.investorId)).size,
      tranches: ts.map((t) => ({ trancheId: t.id, name: t.name, ...split(xs.filter((x) => x.trancheId === t.id)) })),
    };
  }).sort((a, b) => b.totalAmount - a.totalAmount);
}

const TRANCHES_SORTED = () => [...TRANCHES].sort((a, b) => a.openDate.localeCompare(b.openDate));
