import { AS_OF, addDays, daysBetween } from '../../data/asOf';
import { INVESTORS, SUBSCRIPTIONS, TRANSACTIONS } from '../../data/investors';
import { PROFILE_CHANGES } from '../../data/profileChanges';
import { TRANCHES } from '../../data/tranches';
import type { Thresholds } from '../../data/thresholds';
import { inRange, type Range } from '../period';
import { isKycIncomplete, isAmlIncomplete } from './investors';

export type ActivityTag = 'Deposit' | 'Subscription' | 'Withdrawal' | 'Payout' | 'Onboarding' | 'Profile update' | 'Pending' | 'Failed';
export type ActivityTab = 'all' | 'subscriptions' | 'deposits' | 'profile';

export interface ActivityEvent {
  id: string;
  investorId: string;
  tag: ActivityTag;
  /** One line, e.g. "Top-up received" or "Updated investor type". */
  text: string;
  amount: number | null;
  date: string;
  time: string;
  /** Needs a human look (failed payment, bank change awaiting review). */
  flag: boolean;
  tab: ActivityTab;
}

const trancheName = new Map(TRANCHES.map((t) => [t.id, t.name]));

/** Deterministic HH:MM so the synthetic feed reads like a real one. */
function timeFor(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${String(8 + (h % 11)).padStart(2, '0')}:${String((h >>> 5) % 60).padStart(2, '0')}`;
}


let cache: ActivityEvent[] | null = null;

/** Every investor event up to the reporting date, newest first. */
export function allActivity(): ActivityEvent[] {
  if (cache) return cache;
  const ev: ActivityEvent[] = [];
  const add = (e: Omit<ActivityEvent, 'time'> & { time?: string }) => ev.push({ ...e, time: e.time ?? timeFor(e.id) });

  for (const i of INVESTORS) {
    add({ id: `${i.id}-reg`, investorId: i.id, tag: 'Onboarding', text: 'Registered', amount: null, date: i.registeredOn, flag: false, tab: 'all' });
    if (i.kycCompletedOn) add({ id: `${i.id}-kyc`, investorId: i.id, tag: 'Onboarding', text: 'KYC check completed', amount: null, date: i.kycCompletedOn, flag: false, tab: 'all' });
    if (i.amlCompletedOn) add({ id: `${i.id}-aml`, investorId: i.id, tag: 'Onboarding', text: 'AML completed', amount: null, date: i.amlCompletedOn, flag: false, tab: 'all' });
    if (i.approvedOn) add({ id: `${i.id}-appr`, investorId: i.id, tag: 'Onboarding', text: 'Account approved', amount: null, date: i.approvedOn, flag: false, tab: 'all' });
  }
  for (const s of SUBSCRIPTIONS) {
    const name = trancheName.get(s.trancheId) ?? s.trancheId;
    const text = s.status === 'Rejected' ? `Subscription rejected · ${name}` : s.status === 'Cancelled' ? `Subscription cancelled · ${name}` : `New subscription · ${name}`;
    add({ id: s.id, investorId: s.investorId, tag: s.status === 'Rejected' ? 'Failed' : 'Subscription', text, amount: s.amount, date: s.requestedOn, flag: false, tab: 'subscriptions' });
  }
  for (const t of TRANSACTIONS) {
    if (t.date > AS_OF) continue;
    if (t.type === 'Top-up') {
      const manual = t.channel === 'Manual';
      const text = t.status === 'Failed' ? 'Deposit failed' : t.status === 'Pending' ? 'Deposit pending' : manual ? 'Deposit credited by back office' : 'Deposit received';
      add({ id: t.id, investorId: t.investorId, tag: t.status === 'Failed' ? 'Failed' : t.status === 'Pending' ? 'Pending' : 'Deposit', text, amount: t.amount, date: t.date, flag: t.status === 'Failed', tab: 'deposits' });
    } else if (t.type === 'Withdrawal') {
      add({ id: t.id, investorId: t.investorId, tag: 'Withdrawal', text: 'Withdrawal completed', amount: t.amount, date: t.date, flag: false, tab: 'all' });
    } else {
      add({ id: t.id, investorId: t.investorId, tag: 'Payout', text: 'Maturity payout', amount: t.amount, date: t.date, flag: false, tab: 'all' });
    }
  }
  for (const c of PROFILE_CHANGES) {
    add({ id: c.id, investorId: c.investorId, tag: 'Profile update', text: c.summary, amount: null, date: c.date, time: c.time, flag: c.status === 'Pending review', tab: 'profile' });
  }
  cache = ev.sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  return cache;
}

export function activityIn(r: Range, tab: ActivityTab = 'all'): ActivityEvent[] {
  return allActivity().filter((e) => inRange(e.date, r) && (tab === 'all' || e.tab === tab));
}

// ---- Priority exceptions ------------------------------------------------------------------

export interface InvestorException {
  key: 'failed' | 'large' | 'roundtrip' | 'bank' | 'stalls' | 'aml' | 'review';
  title: string;
  rule: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Review';
  ids: string[];
  /** Number of items (transactions for money signals, investors otherwise). */
  count: number;
}

const lastStep = (id: string) => {
  const i = INVESTORS.find((x) => x.id === id)!;
  return [i.registeredOn, i.onboardingStartedOn, i.kycCompletedOn, i.amlCompletedOn].filter((d): d is string => !!d).sort().pop()!;
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

/** Account alerts: account-behaviour signals and onboarding issues that need follow-up, most urgent first. */
export function investorExceptions(th: Thresholds): InvestorException[] {
  const since = addDays(AS_OF, -30);
  const inWindow = (d: string) => d >= since && d <= AS_OF;
  const topups = TRANSACTIONS.filter((t) => t.type === 'Top-up');
  const failed = topups.filter((t) => t.status === 'Failed' && inWindow(t.date));

  // Large deposit vs profile: at least RM 200k and 3x the investor's usual (median) earlier top-up.
  const ok = topups.filter((t) => t.status === 'Successful');
  const large = ok.filter((t) => {
    if (!inWindow(t.date) || t.amount < 200_000) return false;
    const earlier = ok.filter((x) => x.investorId === t.investorId && x.date < t.date).map((x) => x.amount);
    return earlier.length > 0 && t.amount >= 3 * median(earlier);
  });

  // Deposit then quick withdrawal: money in, then at least 90% back out within 7 days, with no subscription between.
  const roundtrip = ok.filter((t) => {
    if (!inWindow(t.date)) return false;
    const out = TRANSACTIONS.find((w) => w.investorId === t.investorId && w.type === 'Withdrawal' && w.status === 'Completed'
      && w.date >= t.date && daysBetween(t.date, w.date) <= 7 && w.amount >= 0.9 * t.amount);
    if (!out) return false;
    return !SUBSCRIPTIONS.some((s) => s.investorId === t.investorId && s.requestedOn >= t.date && s.requestedOn <= out.date);
  });

  const bank = PROFILE_CHANGES.filter((c) => c.type === 'Bank account' && c.status === 'Pending review');
  const stalls = INVESTORS.filter((i) => isKycIncomplete(i) && daysBetween(lastStep(i.id), AS_OF) >= 7);
  const aml = INVESTORS.filter((i) => (isAmlIncomplete(i) || (i.amlCompletedOn && !i.approvedOn)) && daysBetween(lastStep(i.id), AS_OF) >= 7);
  const review = new Set([
    ...INVESTORS.filter((i) => i.accountStatus === 'Under review').map((i) => i.id),
    ...PROFILE_CHANGES.filter((c) => c.type !== 'Bank account' && c.status === 'Pending review').map((c) => c.investorId),
  ]);
  const uniq = (xs: { investorId: string }[]) => [...new Set(xs.map((x) => x.investorId))];

  return [
    {
      key: 'failed', title: 'Failed top-ups', rule: 'Failed in the last 30 days. Retry or contact the investor.',
      severity: failed.some((t) => t.amount >= th.highValueTopUp) ? 'Critical' : 'High', ids: uniq(failed), count: failed.length,
    },
    { key: 'large', title: 'Large deposit vs profile', rule: 'RM 200k+ and 3x the usual top-up, last 30 days.', severity: 'High', ids: uniq(large), count: large.length },
    { key: 'roundtrip', title: 'Deposit then quick withdrawal', rule: 'Withdrawn within 7 days without investing.', severity: 'High', ids: uniq(roundtrip), count: roundtrip.length },
    { key: 'bank', title: 'Recent bank-account change', rule: 'Verify before the next withdrawal.', severity: 'High', ids: uniq(bank), count: bank.length },
    { key: 'stalls', title: 'Onboarding stalls', rule: 'Stuck at KYC for 7+ days.', severity: 'Medium', ids: stalls.map((i) => i.id), count: stalls.length },
    { key: 'aml', title: 'AML aging', rule: 'AML or approval pending 7+ days.', severity: 'Medium', ids: aml.map((i) => i.id), count: aml.length },
    { key: 'review', title: 'Accounts under review', rule: 'Funding check or ID re-check in progress.', severity: 'Review', ids: [...review], count: review.size },
  ];
}
