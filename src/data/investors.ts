import { AS_OF, addDays, daysBetween } from './asOf';
import { CSV_PEOPLE, type CsvPerson } from './csvPeople';
import { createRng, roundTo } from './prng';
import { PROFILE_CHANGES } from './profileChanges';
import { DORMANT_ID, PLANNED_SUBS } from './subscriptionPlan';
import { TRANCHES } from './tranches';
import { TRADE_PLAN, tradeCash, type Trade } from './tradeRows';
import type { Investor, StepStatus, Subscription, Transaction, Tranche } from './types';

/*
 * The investor base comes from the Tableau export (synthetic, modelled on the KLDX database; see csvPeople.ts):
 * names, statuses, dates, risk rating, investor type, profile fields and money (total subscribed, held now, wallet).
 * What the export does not hold is generated here, deterministically: which tranche each investor's money went into
 * (subscriptionPlan.ts), wallet top-ups and withdrawals that leave each wallet at its database balance, secondary
 * trades, and the planted cases behind the Account alerts.
 */

const rng = createRng(20261231);
const trancheById = new Map(TRANCHES.map((t) => [t.id, t]));
const isCurrentTranche = (t: Tranche) => ['Closed', 'Issued / Settled'].includes(t.stage);
const initialsOf = (name: string) => name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).map((w) => w[0].toUpperCase()).join('');

// ---- Investors and onboarding timelines -------------------------------------------------

const people = new Map(CSV_PEOPLE.map((p) => [p.id, p]));
const investors: Investor[] = CSV_PEOPLE.map((p, i) => {
  const started = p.kycStatus === 'NEW' ? null : addDays(p.created, 1 + (i % 3));
  const kyc: StepStatus = p.kycDone ? 'Completed' : started ? 'Incomplete' : 'Not started';
  const aml: StepStatus = p.amlDone ? 'Completed' : p.kycDone ? 'Incomplete' : 'Not started';
  return {
    id: p.id,
    name: p.name,
    initials: initialsOf(p.name),
    type: 'Individual',
    classification: p.investorType ?? 'Retail',
    investorType: p.investorType,
    registeredOn: p.created,
    // Synthetic (the export has no email step). Derived without the PRNG; registered-only accounts may not have verified.
    emailVerifiedOn: p.kycStatus === 'NEW' && i % 3 === 0 ? null : addDays(p.created, i % 2),
    onboardingStartedOn: started,
    kycCompletedOn: p.kycDone,
    amlCompletedOn: p.amlDone,
    approvedOn: p.approved,
    kyc, aml,
    kycStatus: p.kycStatus,
    amlStatus: p.amlStatus,
    riskRating: p.risk,
    accountStatus: 'Registered',
    issues: [],
    lastActivity: p.created,
    lastLogin: p.lastLogin,
    referredBy: p.referredBy && people.has(p.referredBy) ? p.referredBy : null,
    profile: p.profile,
  };
});

// ---- Subscriptions ----------------------------------------------------------------------

const subs: Subscription[] = [];
let subSeq = 1;
const addSub = (investorId: string, t: Tranche, amount: number, requestedOn: string, status: Subscription['status']) => {
  subs.push({ id: `SUB-${String(subSeq++).padStart(4, '0')}`, investorId, trancheId: t.id, amount, requestedOn, status });
};
/** A request date inside the tranche's window, never before the investor was approved. */
const requestDate = (t: Tranche, approved: string) => {
  const start = approved > t.openDate ? approved : t.openDate;
  const end = t.closeDate < AS_OF ? t.closeDate : AS_OF;
  return addDays(start, rng.int(0, Math.max(0, daysBetween(start, end) - 1)));
};

for (const s of PLANNED_SUBS) {
  const p = people.get(s.investorId)!;
  const t = trancheById.get(s.trancheId)!;
  addSub(p.id, t, s.amount, requestDate(t, p.approved!), s.kind === 'live' ? 'Pending' : 'Allocated');
}
// A few requests per tranche that never count toward subscriptions or revenue.
const investedPeople = CSV_PEOPLE.filter((p) => p.total > 0 && p.approved);
for (const t of TRANCHES) {
  if (t.stage === 'Upcoming' || t.stage === 'Open') continue;
  const pool = investedPeople.filter((p) => daysBetween(p.approved!, t.closeDate) >= 2);
  if (!pool.length) continue;
  for (let i = rng.int(1, 3); i > 0; i--) {
    const p = rng.pick(pool);
    addSub(p.id, t, roundTo(rng.range(20_000, 180_000), 1000), requestDate(t, p.approved!), rng.next() < 0.55 ? 'Rejected' : 'Cancelled');
  }
}
subs.sort((a, b) => a.requestedOn.localeCompare(b.requestedOn) || a.id.localeCompare(b.id));

/** Investors with money in a tranche that has since matured and been repaid. */
export const REDEEM_IDS = new Set(subs.filter((s) => s.status === 'Allocated' && trancheById.get(s.trancheId)!.stage === 'Matured').map((s) => s.investorId));

// ---- Secondary trades ---------------------------------------------------------------------

/*
 * Trades follow the plan (date, seller, buyer, size, price) but must be held: if the seller does not hold enough of
 * the planned tranche on the trade date, the trade moves to the seller's largest holding in another issued, unmatured
 * tranche, and the size is capped at what they hold. Trades net to zero per tranche, so tranche totals do not move.
 */
const holdKey = (i: string, t: string) => `${i}|${t}`;
const tradable = (t: Tranche, d: string) => t.issueDate <= d && t.maturityDate > AS_OF && isCurrentTranche(t);
const built: Trade[] = [];
{
  const held = new Map<string, number>();
  const plan = [...TRADE_PLAN].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const holdingAt = (inv: string, tr: string, d: string) => subs.filter((s) => s.investorId === inv && s.trancheId === tr && s.status === 'Allocated' && trancheById.get(tr)!.issueDate <= d)
    .reduce((a, s) => a + s.amount, 0) + (held.get(holdKey(inv, tr)) ?? 0);
  const approvedOn = new Map(CSV_PEOPLE.map((x) => [x.id, x.approved]));
  for (const p0 of plan) {
    // A buyer must be fully verified on the trade date: a planned trade before that moves to three days after approval.
    const ok = approvedOn.get(p0.buyerId);
    if (!ok) continue;
    const p = ok >= p0.date ? { ...p0, date: addDays(ok, 3) } : p0;
    if (p.date > AS_OF) continue;
    let tr = p.trancheId;
    if (!trancheById.has(tr) || !tradable(trancheById.get(tr)!, p.date) || holdingAt(p.sellerId, tr, p.date) < p.face) {
      const options = TRANCHES.filter((t) => tradable(t, p.date)).map((t) => ({ id: t.id, h: holdingAt(p.sellerId, t.id, p.date) })).filter((o) => o.h >= 10_000).sort((a, b) => b.h - a.h);
      if (!options.length) continue;
      tr = options[0].id;
    }
    const can = Math.floor(holdingAt(p.sellerId, tr, p.date) / 10_000) * 10_000;
    const face = Math.min(p.face, can);
    if (face < 10_000) continue;
    held.set(holdKey(p.sellerId, tr), (held.get(holdKey(p.sellerId, tr)) ?? 0) - face);
    held.set(holdKey(p.buyerId, tr), (held.get(holdKey(p.buyerId, tr)) ?? 0) + face);
    built.push({ ...p, trancheId: tr, face });
  }
}
export const TRADES: Trade[] = built.sort((a, b) => a.id.localeCompare(b.id));

// ---- Wallet transactions ----------------------------------------------------------------

const txns: Transaction[] = [];
let txSeq = 1;
const addTxn = (t: Omit<Transaction, 'id'>) => txns.push({ id: `TXN-${String(txSeq++).padStart(5, '0')}`, ...t });

/*
 * Planted cases (synthetic) behind the Account alerts. They are added first; every wallet is then balanced so it
 * ends at the database's available balance. The two deliberate exceptions are the planted ledger faults below.
 */
// Completed withdrawals for a spread of investors.
const WITHDRAWERS = new Set(['45987', '82750', '33207', '82739', '37634', '71589', '96054', '47598', '91353', '87173', '65572']);
// Failed top-ups (final status) and pending top-ups (excluded from failed counts).
const FAILED: [string, number, string, string][] = [
  ['35942', 750_000, '2026-12-27', 'Bank rejected: payer name does not match account holder'],
  ['13621', 48_000, '2026-12-22', 'FPX session timed out'],
  ['15886', 120_000, '2026-12-17', 'Exceeded bank daily transfer limit'],
  ['96054', 9_500, '2026-12-29', 'Insufficient funds at source bank'],
  ['10363', 15_000, '2026-12-10', 'FPX session timed out'],
  ['82750', 260_000, '2026-12-02', 'Exceeded bank daily transfer limit'],
  ['73440', 30_000, '2026-11-20', 'Payment gateway error'],
  ['87173', 5_000, '2026-11-05', 'Insufficient funds at source bank'],
  ['72550', 75_000, '2026-12-28', 'Bank rejected: account type not supported'],
];
const PENDING_TOPUPS: [string, number, string][] = [['75943', 60_000, '2026-12-30'], ['90929', 12_000, '2026-12-31'], ['72550', 25_000, '2026-12-30']];
for (const [investorId, amount, date, note] of FAILED) addTxn({ investorId, type: 'Top-up', amount, date, status: 'Failed', note });
for (const [investorId, amount, date] of PENDING_TOPUPS) addTxn({ investorId, type: 'Top-up', amount, date, status: 'Pending', note: 'Awaiting bank confirmation' });
// Money in and straight back out without investing; one deposit far above the investor's usual size.
for (const [investorId, inAmt, inDate, outAmt, outDate] of [['43435', 180_000, '2026-12-29', 175_000, '2026-12-30'], ['65572', 95_000, '2026-12-07', 95_000, '2026-12-10']] as const) {
  addTxn({ investorId, type: 'Top-up', amount: inAmt, date: inDate, status: 'Successful', note: 'FPX online banking' });
  addTxn({ investorId, type: 'Withdrawal', amount: outAmt, date: outDate, status: 'Completed', note: 'To registered bank account' });
}
addTxn({ investorId: '48738', type: 'Top-up', amount: 560_000, date: '2026-12-23', status: 'Successful', note: 'DuitNow transfer' });
// Withdrawal two days after a bank-account change still pending review; another while the account is under review.
addTxn({ investorId: '63024', type: 'Withdrawal', amount: 120_000, date: '2026-12-28', status: 'Completed', note: 'To newly added bank account' });
addTxn({ investorId: '35942', type: 'Withdrawal', amount: 250_000, date: '2026-12-29', status: 'Completed', note: 'To newly added bank account' });
// Dormant since mid-2026, then a large top-up.
addTxn({ investorId: DORMANT_ID, type: 'Top-up', amount: 150_000, date: '2026-12-30', status: 'Successful', note: 'Bank transfer' });
// Planted ledger fault: money in while AML is still incomplete (the wallet does not reconcile to the database here).
addTxn({ investorId: '96074', type: 'Top-up', amount: 50_000, date: '2026-12-28', status: 'Successful', note: 'DuitNow transfer' });

const money = (inv: string) => txns.filter((t) => t.investorId === inv && (t.status === 'Successful' || t.status === 'Completed'));
const CHANNELS = ['FPX online banking', 'DuitNow transfer', 'Bank transfer'];

for (const p of CSV_PEOPLE) {
  const mine = subs.filter((s) => s.investorId === p.id && (s.status === 'Allocated' || s.status === 'Pending'));
  if (!mine.length && p.wallet <= 0 && !money(p.id).length) continue;
  const firstDeposit = p.approved ? addDays(p.approved, rng.int(0, 5)) : addDays(p.created, 5);

  // Maturity returns: principal plus profit credited back to the wallet.
  let returns = 0, lastMaturity = '';
  for (const s of mine.filter((x) => x.status === 'Allocated')) {
    const t = trancheById.get(s.trancheId)!;
    if (t.stage !== 'Matured') continue;
    const amt = Math.round(s.amount * (1 + (t.profitRate * t.tenorMonths) / 12) * 100) / 100;
    returns += amt;
    if (t.maturityDate > lastMaturity) lastMaturity = t.maturityDate;
    addTxn({ investorId: p.id, type: 'Maturity return', amount: amt, date: t.maturityDate, status: 'Completed', note: `${t.name} principal and profit` });
  }
  if (WITHDRAWERS.has(p.id) && p.approved) {
    const amt = roundTo(rng.range(8_000, 60_000), 500);
    const date = addDays(AS_OF, -rng.int(3, 160));
    addTxn({ investorId: p.id, type: 'Withdrawal', amount: amt, date: date < firstDeposit ? addDays(firstDeposit, 20) : date, status: 'Completed', note: 'To registered bank account' });
  }

  // Balance the wallet by replaying the account in date order: whenever money is needed (a subscription, a purchase
  // or a withdrawal), a top-up arrives that day, so the wallet never goes below zero. At the end the wallet is brought
  // to its database balance: a final top-up, or the surplus (usually redemption proceeds) withdrawn to the bank.
  if (p.id === '96074') continue; // planted fault above: leave as is
  type Ev = { date: string; amount: number; order: number };
  const evs: Ev[] = [
    ...money(p.id).map((t) => ({ date: t.date, amount: t.type === 'Withdrawal' ? -t.amount : t.amount, order: t.type === 'Withdrawal' ? 2 : 0 })),
    ...mine.map((s) => ({ date: s.requestedOn, amount: -s.amount, order: 1 })),
    ...built.filter((t) => (t.buyerId === p.id && t.id !== 'TRD-025') || t.sellerId === p.id).map((t) => ({ date: t.date, amount: t.buyerId === p.id ? -tradeCash(t) : tradeCash(t), order: 1 })),
  ].sort((x, y) => x.date.localeCompare(y.date) || x.order - y.order);
  let bal = 0, lastDate = firstDeposit;
  const topUp = (date: string, amount: number) => addTxn({ investorId: p.id, type: 'Top-up', amount: Math.round(amount * 100) / 100, date, status: 'Successful', note: rng.pick(CHANNELS) });
  for (const e of evs) {
    if (e.amount < 0 && bal + e.amount < 0) {
      const need = -(bal + e.amount);
      // Round up to a tidy amount when the investor tops up for a subscription.
      const amt = need >= 1_000 ? Math.ceil(need / 500) * 500 : need;
      const date = e.date < firstDeposit ? e.date : e.date;
      topUp(date, amt);
      bal += amt;
    }
    bal += e.amount;
    if (e.date > lastDate) lastDate = e.date;
  }
  const diff = Math.round((p.wallet - bal) * 100) / 100;
  if (diff >= 0.01) topUp(lastDate > AS_OF ? AS_OF : lastDate, diff);
  else if (diff <= -0.01) addTxn({ investorId: p.id, type: 'Withdrawal', amount: -diff, date: ((d) => (d > AS_OF ? AS_OF : d))(addDays(lastDate, rng.int(2, 9))), status: 'Completed', note: lastMaturity ? 'Redemption proceeds to registered bank account' : 'To registered bank account' });
}

// Money-in channel: bank transfers are credited manually by the back office; FPX and DuitNow are automated.
for (const t of txns) {
  if (t.type !== 'Top-up') continue;
  if (t.status === 'Successful' && t.note === 'Bank transfer') {
    t.channel = 'Manual';
    t.note = 'Bank transfer, credited by back office';
  } else t.channel = 'Investor';
}
txns.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id.localeCompare(b.id)));

// ---- Derived account status, issues and last activity ------------------------------------

/** Date each account was put under review (synthetic). Money movements or trades after it should have been blocked. */
export const UNDER_REVIEW_SINCE: Record<string, string> = { '35942': '2026-12-27' };

const ISSUE_NOTES: Record<string, string[]> = {
  '35942': ['High-value top-up failed (payer name mismatch). Source-of-funds check requested.'],
  '15886': ['Repeated top-up failures due to bank transfer limit.'],
  '72550': ['Top-up rejected: unsupported account type. Investor contacted 29 Dec.'],
};

const subsBy = new Map<string, Subscription[]>();
for (const s of subs) subsBy.set(s.investorId, [...(subsBy.get(s.investorId) ?? []), s]);
const txBy = new Map<string, Transaction[]>();
for (const t of txns) txBy.set(t.investorId, [...(txBy.get(t.investorId) ?? []), t]);

for (const inv of investors) {
  const mine = subsBy.get(inv.id) ?? [];
  const hasCurrent = mine.some((s) => s.status === 'Allocated' && isCurrentTranche(trancheById.get(s.trancheId)!));
  inv.accountStatus = hasCurrent ? 'Active' : inv.approvedOn ? 'Approved' : inv.amlCompletedOn ? 'Pending approval' : inv.onboardingStartedOn ? 'Onboarding' : 'Registered';
  if (UNDER_REVIEW_SINCE[inv.id]) inv.accountStatus = 'Under review';

  const p = people.get(inv.id) as CsvPerson;
  const issues = [...(ISSUE_NOTES[inv.id] ?? [])];
  const age = daysBetween(inv.registeredOn, AS_OF);
  if (p.kycStatus === 'REJECTED') issues.push('KYC rejected. Investor must resubmit documents.');
  else if (inv.kyc === 'Incomplete') issues.push(`KYC check not completed (${age} days since registration).`);
  if (p.amlStatus === 'REJECTED') issues.push('AML screening rejected.');
  else if (inv.aml === 'Incomplete') issues.push(`AML verification incomplete (${age} days since registration).`);
  inv.issues = issues;

  const dates = [
    inv.registeredOn, inv.onboardingStartedOn, inv.kycCompletedOn, inv.amlCompletedOn, inv.approvedOn, inv.lastLogin,
    ...mine.map((s) => s.requestedOn),
    ...(txBy.get(inv.id) ?? []).filter((t) => t.date <= AS_OF).map((t) => t.date),
    ...PROFILE_CHANGES.filter((c) => c.investorId === inv.id).map((c) => c.date),
  ].filter((x): x is string => !!x);
  inv.lastActivity = dates.reduce((a, b) => (b > a ? b : a));
}

export const INVESTORS: Investor[] = investors;
export const SUBSCRIPTIONS: Subscription[] = subs;
export const TRANSACTIONS: Transaction[] = txns;
