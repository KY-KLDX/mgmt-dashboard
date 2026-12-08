import { AS_OF, addDays, daysBetween } from './asOf';
import { createRng, roundTo } from './prng';
import { PROFILE_CHANGES } from './profileChanges';
import { TRANCHES, TRANCHE_FILL } from './tranches';
import { TRADE_PLAN, tradeCash, type Trade } from './tradeRows';
import type { Investor, StepStatus, Subscription, Transaction, Tranche } from './types';

/*
 * Deterministic generator for synthetic investors, subscriptions and wallet transactions.
 * Tranche subscription totals are built from these records, so every tranche figure,
 * investor figure and KPI reconciles by construction. Only investor IDs and initials are
 * stored: no names ship to the browser, so a leaked page cannot link a person to holdings.
 */

type Tier = 'whale' | 'large' | 'mid' | 'small';
type Category =
  | { kind: 'active'; tier: Tier }
  | { kind: 'funded' } // deposited, no current subscription (matured-only or pending-only)
  | { kind: 'approved' } // approved, never deposited
  | { kind: 'pendingApproval' }
  | { kind: 'amlIncomplete' }
  | { kind: 'kycIncomplete' }
  | { kind: 'registered' };

interface Seed {
  initials: string;
  type: 'Individual' | 'Corporate';
  cat: Category;
  reg: string;
  /** Was allocated in a tranche that has since matured and been redeemed. Set below. */
  redeem?: boolean;
  bulk?: boolean;
}

const A = (tier: Tier): Category => ({ kind: 'active', tier });

const HAND_SEEDS: Seed[] = [
  // Active — RM1 million and above
  { initials: 'BTC', type: 'Corporate', cat: A('whale'), reg: '2025-08-12' },
  { initials: 'LKS', type: 'Individual', cat: A('whale'), reg: '2025-08-20' },
  { initials: 'PWH', type: 'Corporate', cat: A('whale'), reg: '2025-09-03' },
  { initials: 'NHI', type: 'Individual', cat: A('whale'), reg: '2025-09-18' },
  { initials: 'RP', type: 'Individual', cat: A('whale'), reg: '2025-10-07' },
  { initials: 'SFO', type: 'Corporate', cat: A('whale'), reg: '2025-11-02' },
  { initials: 'OML', type: 'Individual', cat: A('whale'), reg: '2025-12-15' },
  { initials: 'HEV', type: 'Corporate', cat: A('whale'), reg: '2026-02-09' },
  { initials: 'AS', type: 'Individual', cat: A('whale'), reg: '2026-03-22' },
  // Active — RM500k to below RM1m
  { initials: 'CWK', type: 'Individual', cat: A('large'), reg: '2025-08-25' },
  { initials: 'FAY', type: 'Individual', cat: A('large'), reg: '2025-09-28' },
  { initials: 'KHT', type: 'Corporate', cat: A('large'), reg: '2025-10-30' },
  { initials: 'SM', type: 'Individual', cat: A('large'), reg: '2025-12-02' },
  { initials: 'THW', type: 'Individual', cat: A('large'), reg: '2026-01-14' },
  { initials: 'MHZ', type: 'Individual', cat: A('large'), reg: '2026-02-26' },
  { initials: 'WJH', type: 'Individual', cat: A('large'), reg: '2026-04-08' },
  { initials: 'DE', type: 'Corporate', cat: A('large'), reg: '2026-05-19' },
  // Active — RM100k to below RM500k
  { initials: 'SMA', type: 'Individual', cat: A('mid'), reg: '2025-09-09' },
  { initials: 'GCK', type: 'Individual', cat: A('mid'), reg: '2025-10-21' },
  { initials: 'KR', type: 'Individual', cat: A('mid'), reg: '2025-11-26' },
  { initials: 'AHR', type: 'Individual', cat: A('mid'), reg: '2026-01-06' },
  { initials: 'YSL', type: 'Individual', cat: A('mid'), reg: '2026-02-17' },
  { initials: 'NH', type: 'Individual', cat: A('mid'), reg: '2026-03-30' },
  { initials: 'LKW', type: 'Individual', cat: A('mid'), reg: '2026-05-04' },
  { initials: 'DK', type: 'Individual', cat: A('mid'), reg: '2026-06-15' },
  { initials: 'ZAO', type: 'Individual', cat: A('mid'), reg: '2026-07-20' },
  { initials: 'TBH', type: 'Individual', cat: A('mid'), reg: '2026-08-11' },
  { initials: 'MK', type: 'Corporate', cat: A('mid'), reg: '2026-08-26' },
  // Active — below RM100k
  { initials: 'AK', type: 'Individual', cat: A('small'), reg: '2025-10-14' },
  { initials: 'LZH', type: 'Individual', cat: A('small'), reg: '2026-01-20' },
  { initials: 'PS', type: 'Individual', cat: A('small'), reg: '2026-03-05' },
  { initials: 'NIH', type: 'Individual', cat: A('small'), reg: '2026-04-27' },
  { initials: 'CKY', type: 'Individual', cat: A('small'), reg: '2026-06-02' },
  { initials: 'HFA', type: 'Individual', cat: A('small'), reg: '2026-07-08' },
  { initials: 'LPS', type: 'Individual', cat: A('small'), reg: '2026-08-18' },
  { initials: 'AN', type: 'Individual', cat: A('small'), reg: '2026-09-01' },
  { initials: 'SR', type: 'Individual', cat: A('small'), reg: '2026-09-08' },
  // Funded, no current subscription
  { initials: 'KTC', type: 'Individual', cat: { kind: 'funded' }, reg: '2025-09-01' },
  { initials: 'RMI', type: 'Individual', cat: { kind: 'funded' }, reg: '2025-10-05' },
  { initials: 'VA', type: 'Individual', cat: { kind: 'funded' }, reg: '2025-11-11' },
  { initials: 'LSP', type: 'Individual', cat: { kind: 'funded' }, reg: '2026-05-25' },
  { initials: 'IN', type: 'Individual', cat: { kind: 'funded' }, reg: '2026-07-29' },
  { initials: 'SMR', type: 'Corporate', cat: { kind: 'funded' }, reg: '2026-09-15' },
  // Approved, not yet funded
  { initials: 'TWL', type: 'Individual', cat: { kind: 'approved' }, reg: '2026-06-23' },
  { initials: 'HS', type: 'Individual', cat: { kind: 'approved' }, reg: '2026-08-04' },
  { initials: 'GM', type: 'Individual', cat: { kind: 'approved' }, reg: '2026-09-21' },
  // Pending account approval
  { initials: 'NSL', type: 'Individual', cat: { kind: 'pendingApproval' }, reg: '2026-10-06' },
  { initials: 'FR', type: 'Individual', cat: { kind: 'pendingApproval' }, reg: '2026-10-11' },
  // AML incomplete
  { initials: 'CLY', type: 'Individual', cat: { kind: 'amlIncomplete' }, reg: '2026-08-30' },
  { initials: 'SND', type: 'Individual', cat: { kind: 'amlIncomplete' }, reg: '2026-09-24' },
  { initials: 'MR', type: 'Individual', cat: { kind: 'amlIncomplete' }, reg: '2026-10-08' },
  { initials: 'TMH', type: 'Corporate', cat: { kind: 'amlIncomplete' }, reg: '2026-10-15' },
  // KYC incomplete
  { initials: 'KJJ', type: 'Individual', cat: { kind: 'kycIncomplete' }, reg: '2026-09-02' },
  { initials: 'AJ', type: 'Individual', cat: { kind: 'kycIncomplete' }, reg: '2026-09-27' },
  { initials: 'LWX', type: 'Individual', cat: { kind: 'kycIncomplete' }, reg: '2026-10-13' },
  { initials: 'RH', type: 'Individual', cat: { kind: 'kycIncomplete' }, reg: '2026-10-19' },
  // Registered only
  { initials: 'PHM', type: 'Individual', cat: { kind: 'registered' }, reg: '2026-10-17' },
  { initials: 'DI', type: 'Individual', cat: { kind: 'registered' }, reg: '2026-10-21' },
];

// Hand-made investors registered before 2026 were in the first (now redeemed) tranches.
for (const s of HAND_SEEDS) s.redeem = (s.cat.kind === 'active' || s.cat.kind === 'funded') && s.reg < '2026-01-01';

/*
 * Bulk synthetic investors so the base matches KLDX's real scale as at 8 Dec 2026 (approximate):
 * ~2,190 registered, 490 fully verified, ~195 who have ever been allocated tokens, 145 holding now,
 * 119 fully redeemed from a matured tranche (about 70 of them rolled into a later tranche).
 * Generated with a separate PRNG so the hand-made investors above keep their timelines.
 */
export const TARGETS = { registered: 2190, verified: 490, pendingApproval: 45, amlIncomplete: 260, kycIncomplete: 470, deposited: 265, holding: 145, redeemed: 119, rolledOver: 70 };
const rng2 = createRng(20261208);
const LETTERS = 'ABCDEFGHIJKLMNOPRSTWYZ';
const bulkInitials = () => Array.from({ length: rng2.next() < 0.55 ? 3 : 2 }, () => LETTERS[Math.floor(rng2.next() * LETTERS.length)]).join('');
/** A registration date between two dates; skew > 0 leans toward the later date (recent sign-ups). */
const regBetween = (from: string, to: string, skew = 0) => addDays(from, Math.floor(Math.pow(rng2.next(), 1 / (1 + skew)) * daysBetween(from, to)));
const bulkTier = (): Tier => { const x = rng2.next(); return x < 0.02 ? 'whale' : x < 0.12 ? 'large' : x < 0.45 ? 'mid' : 'small'; };
const count = (f: (s: Seed) => boolean) => HAND_SEEDS.filter(f).length;
const isActive = (s: Seed) => s.cat.kind === 'active';
const BULK: Seed[] = [];
const addBulk = (n: number, cat: () => Category, from: string, to: string, skew = 0, redeem = false) => {
  for (let i = 0; i < n; i++) BULK.push({ initials: bulkInitials(), type: rng2.next() < 0.05 ? 'Corporate' : 'Individual', cat: cat(), reg: regBetween(from, to, skew), redeem, bulk: true });
};
const T = TARGETS;
const handVerified = count((s) => ['active', 'funded', 'approved'].includes(s.cat.kind));
const handDeposited = count((s) => ['active', 'funded'].includes(s.cat.kind));
const bulkRolled = T.rolledOver - count((s) => isActive(s) && !!s.redeem);
// Holding now and redeemed (rolled over), holding now only, redeemed then left, deposited but never invested.
addBulk(bulkRolled, () => ({ kind: 'active', tier: bulkTier() }), '2025-08-10', '2025-12-15', 0, true);
addBulk(T.holding - count(isActive) - bulkRolled, () => ({ kind: 'active', tier: bulkTier() }), '2025-09-01', '2026-11-05', 0.6);
addBulk(T.redeemed - T.rolledOver - count((s) => s.cat.kind === 'funded' && !!s.redeem), () => ({ kind: 'funded' }), '2025-08-10', '2025-12-15', 0, true);
const investedSoFar = T.redeemed + T.holding - T.rolledOver;
addBulk(T.deposited - investedSoFar - count((s) => s.cat.kind === 'funded' && !s.redeem), () => ({ kind: 'funded' }), '2025-09-01', '2026-11-15', 0.5);
addBulk(T.verified - handVerified - (T.deposited - handDeposited), () => ({ kind: 'approved' }), '2025-08-10', '2026-11-15', 0.5);
addBulk(T.pendingApproval - count((s) => s.cat.kind === 'pendingApproval'), () => ({ kind: 'pendingApproval' }), '2026-09-20', '2026-11-20', 1);
addBulk(T.amlIncomplete - count((s) => s.cat.kind === 'amlIncomplete'), () => ({ kind: 'amlIncomplete' }), '2025-10-01', '2026-11-28', 1.5);
addBulk(T.kycIncomplete - count((s) => s.cat.kind === 'kycIncomplete'), () => ({ kind: 'kycIncomplete' }), '2025-08-10', '2026-12-06', 1.5);
addBulk(T.registered - HAND_SEEDS.length - BULK.length, () => ({ kind: 'registered' }), '2025-08-10', '2026-12-08', 1.2);
BULK.sort((a, b) => (a.reg < b.reg ? -1 : 1));
const SEEDS: Seed[] = [...HAND_SEEDS, ...BULK];

const rng = createRng(20261023);

const TIER_TICKET: Record<Tier, [number, number]> = {
  whale: [350_000, 1_100_000],
  large: [55_000, 190_000],
  mid: [25_000, 110_000],
  small: [5_000, 28_000],
};
const TIER_JOIN: Record<Tier, number> = { whale: 0.55, large: 0.36, mid: 0.3, small: 0.18 };

interface Draft {
  inv: Investor;
  cat: Category;
  firstDeposit: string | null;
  /** In the redeemed (matured) tranches. */
  redeem: boolean;
}

// ---- Investors and onboarding timelines -------------------------------------------------

const drafts: Draft[] = SEEDS.map((s, i) => {
  const id = `INV-${1001 + i * 3 + (i % 2)}`;
  const k = s.cat.kind;
  const started = k === 'registered' ? null : addDays(s.reg, rng.int(0, 2));
  const kycDone = ['registered', 'kycIncomplete'].includes(k) ? null : addDays(started!, rng.int(1, 5));
  const amlDone = kycDone && k !== 'amlIncomplete' ? addDays(kycDone, rng.int(1, 8)) : null;
  const approved = amlDone && k !== 'pendingApproval' ? addDays(amlDone, rng.int(1, 4)) : null;
  const firstDeposit = approved && (k === 'active' || k === 'funded') ? addDays(approved, rng.int(0, 9)) : null;

  const kyc: StepStatus = kycDone ? 'Completed' : started ? 'Incomplete' : 'Not started';
  const aml: StepStatus = amlDone ? 'Completed' : kycDone ? 'Incomplete' : 'Not started';

  const inv: Investor = {
    id,
    initials: s.initials,
    type: s.type,
    // Synthetic classification: large holders and companies are sophisticated; a few individuals are angels.
    classification: s.type === 'Corporate' || (s.cat.kind === 'active' && s.cat.tier === 'whale') ? 'Sophisticated' : i % 5 === 2 ? 'Angel' : 'Retail',
    registeredOn: s.reg,
    // Derived without the PRNG so every other generated figure stays the same. Registered-only accounts have not verified.
    emailVerifiedOn: k === 'registered' ? (s.bulk && i % 3 !== 0 ? addDays(s.reg, i % 2) : null) : addDays(s.reg, i % 2),
    onboardingStartedOn: started,
    kycCompletedOn: kycDone,
    amlCompletedOn: amlDone,
    approvedOn: approved,
    kyc,
    aml,
    accountStatus: 'Registered',
    issues: [],
    lastActivity: s.reg,
  };
  return { inv, cat: s.cat, firstDeposit, redeem: !!s.redeem };
});

// ---- Subscriptions ----------------------------------------------------------------------

const subs: Subscription[] = [];
let subSeq = 1;
const addSub = (investorId: string, t: Tranche, amount: number, requestedOn: string, status: Subscription['status']) => {
  subs.push({ id: `SUB-${String(subSeq++).padStart(4, '0')}`, investorId, trancheId: t.id, amount, requestedOn, status });
};

const isCurrentTranche = (t: Tranche) => ['Closed', 'Issued / Settled'].includes(t.stage);
const isLiveTranche = (t: Tranche) => ['Open', 'Fully Subscribed'].includes(t.stage);

const requestDate = (t: Tranche, from: string | null) => {
  const start = from && from > t.openDate ? from : t.openDate;
  const end = t.stage === 'Open' || t.stage === 'Fully Subscribed' ? (t.closeDate < AS_OF ? t.closeDate : AS_OF) : t.closeDate;
  const span = Math.max(0, daysBetween(start, end) - 1);
  return addDays(start, rng.int(0, span));
};

/** Planted dormant account (see Account alerts): nothing after January 2026. */
const DORMANT = new Set(['INV-1085']);
const eligible = (d: Draft, t: Tranche) => d.firstDeposit !== null && daysBetween(d.firstDeposit, t.closeDate) >= 2 && (!isLiveTranche(t) || d.firstDeposit <= AS_OF)
  && (!DORMANT.has(d.inv.id) || t.closeDate <= '2026-01-31')
  && (t.stage === 'Matured' ? d.redeem : !isCurrentTranche(t) || d.cat.kind === 'active');

const activeDrafts = drafts.filter((d) => d.cat.kind === 'active');
const fundedDrafts = drafts.filter((d) => d.cat.kind === 'funded');
const redeemDrafts = drafts.filter((d) => d.redeem);
/** Investors planned into the matured (redeemed) tranches. */
export const REDEEM_IDS = new Set(redeemDrafts.map((d) => d.inv.id));
const isMatured = (t: Tranche) => t.stage === 'Matured';
const trancheById0 = new Map(TRANCHES.map((t) => [t.id, t]));

const ticket = (tier: Tier) => roundTo(rng.range(...TIER_TICKET[tier]), 1000);

for (const t of TRANCHES) {
  if (t.stage === 'Upcoming') continue;
  const pool = roundTo(t.target * TRANCHE_FILL[t.id], 1000);
  const status: Subscription['status'] = isLiveTranche(t) ? 'Pending' : 'Allocated';
  let filled = 0;

  // Matured tranches: the redeemed group only. Current tranches: investors holding now. Live: anyone funded.
  const participants = isMatured(t) ? redeemDrafts : isCurrentTranche(t) ? activeDrafts : [...activeDrafts, ...fundedDrafts];
  const guaranteed = new Set<string>();

  // Every member of a group needs at least one allocation in that group's tranches: give each one a home tranche.
  const homeGroup = isMatured(t) ? redeemDrafts : isCurrentTranche(t) ? activeDrafts : [];
  const sameKind = (x: Tranche) => (isMatured(t) ? isMatured(x) : isCurrentTranche(x));
  for (const d of homeGroup) {
    if (subs.some((s) => s.investorId === d.inv.id && sameKind(trancheById0.get(s.trancheId)!))) continue;
    const options = TRANCHES.filter((x) => sameKind(x) && eligible(d, x));
    const lastOption = options[options.length - 1];
    if (lastOption?.id === t.id || (options.includes(t) && rng.next() < 0.35)) {
      // Home allocations in a matured tranche are kept small so every redeemed investor fits; larger tickets come in the fill below.
      const tier: Tier = isMatured(t) ? 'small' : d.cat.kind === 'active' ? d.cat.tier : 'mid';
      const amt = Math.min(ticket(tier), roundTo(pool * 0.08, 1000), pool - filled);
      if (amt >= 5000) {
        addSub(d.inv.id, t, amt, requestDate(t, d.firstDeposit), status);
        filled += amt;
        guaranteed.add(d.inv.id);
      }
    }
  }

  let guard = 0;
  while (filled < pool && guard++ < 40) {
    for (const d of rng.shuffle(participants)) {
      if (filled >= pool) break;
      if (!eligible(d, t) || guaranteed.has(d.inv.id)) continue;
      if (subs.some((s) => s.investorId === d.inv.id && s.trancheId === t.id)) continue;
      const tier: Tier = d.cat.kind === 'active' ? d.cat.tier : 'mid';
      if (rng.next() > TIER_JOIN[tier]) continue;
      const remaining = pool - filled;
      let amt = Math.min(ticket(tier), remaining);
      if (remaining - amt < 5000) amt = remaining;
      addSub(d.inv.id, t, amt, requestDate(t, d.firstDeposit), status);
      filled += amt;
    }
  }

  // A few requests that never count toward successful subscriptions or revenue.
  if (t.stage !== 'Open' || t.id === 'TR-2619') {
    const extras = rng.int(1, 3);
    for (let i = 0; i < extras; i++) {
      const d = rng.pick(isMatured(t) ? redeemDrafts : activeDrafts);
      if (!eligible(d, t)) continue;
      const st = rng.next() < 0.55 ? 'Rejected' : 'Cancelled';
      addSub(d.inv.id, t, roundTo(rng.range(20_000, 180_000), 1000), requestDate(t, d.firstDeposit), st);
    }
  }
}

// ---- Secondary trades ---------------------------------------------------------------------

/*
 * Trades follow the plan (date, seller, buyer, size, price) but must be held: if the seller does not hold enough of
 * the planned tranche on the trade date, the trade moves to the seller's largest holding in another issued, unmatured
 * tranche, and the size is capped at what they hold. Planned pairs (linked accounts, the price move, the overspend)
 * keep their seller and buyer.
 */
const holdKey = (i: string, t: string) => `${i}|${t}`;
const tradable = (t: Tranche, d: string) => t.issueDate <= d && t.maturityDate > AS_OF && (t.stage === 'Issued / Settled' || t.stage === 'Closed');
const built: Trade[] = [];
{
  const held = new Map<string, number>();
  const plan = [...TRADE_PLAN].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const holdingAt = (inv: string, tr: string, d: string) => subs.filter((s) => s.investorId === inv && s.trancheId === tr && s.status === 'Allocated' && trancheById0.get(tr)!.issueDate <= d)
    .reduce((a, s) => a + s.amount, 0) + (held.get(holdKey(inv, tr)) ?? 0);
  for (const p of plan) {
    let tr = p.trancheId;
    if (!tradable(trancheById0.get(tr)!, p.date) || holdingAt(p.sellerId, tr, p.date) < p.face) {
      const options = TRANCHES.filter((t) => tradable(t, p.date)).map((t) => ({ id: t.id, h: holdingAt(p.sellerId, t.id, p.date) })).filter((o) => o.h >= 10_000).sort((a, b) => b.h - a.h);
      if (!options.length) continue;
      tr = options[0].id;
    }
    const face = Math.min(p.face, roundTo(holdingAt(p.sellerId, tr, p.date), 10_000) > holdingAt(p.sellerId, tr, p.date) ? Math.floor(holdingAt(p.sellerId, tr, p.date) / 10_000) * 10_000 : roundTo(holdingAt(p.sellerId, tr, p.date), 10_000));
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

const trancheById = new Map(TRANCHES.map((t) => [t.id, t]));

// Completed withdrawals for a spread of investors (some remain active).
const WITHDRAWERS = new Set(['INV-1005', 'INV-1013', 'INV-1031', 'INV-1043', 'INV-1055', 'INV-1073', 'INV-1089', 'INV-1113', 'INV-1115', 'INV-1121', 'INV-1125']);

for (const d of drafts) {
  if (!d.firstDeposit) continue;
  const mine = subs.filter((s) => s.investorId === d.inv.id);
  const allocated = mine.filter((s) => s.status === 'Allocated');
  const pending = mine.filter((s) => s.status === 'Pending');

  // Maturity returns: principal plus synthetic profit credited back to the wallet.
  let returns = 0;
  for (const s of allocated) {
    const t = trancheById.get(s.trancheId)!;
    if (t.stage === 'Matured') {
      const amt = Math.round(s.amount * (1 + (t.profitRate * t.tenorMonths) / 12));
      returns += amt;
      addTxn({ investorId: d.inv.id, type: 'Maturity return', amount: amt, date: t.maturityDate, status: 'Completed', note: `${t.name} principal and profit` });
    }
  }

  let withdrawn = 0;
  if (d.redeem && d.cat.kind === 'funded' && returns > 0) {
    // Redeemed and did not roll over: most of the maturity proceeds go back to the bank.
    const last = allocated.map((s) => trancheById.get(s.trancheId)!.maturityDate).sort().pop()!;
    const amt = roundTo(returns * rng.range(0.85, 1), 500);
    withdrawn += amt;
    addTxn({ investorId: d.inv.id, type: 'Withdrawal', amount: amt, date: addDays(last, rng.int(2, 9)), status: 'Completed', note: 'To registered bank account' });
  }
  if (WITHDRAWERS.has(d.inv.id)) {
    const n = rng.int(1, 2);
    for (let i = 0; i < n; i++) {
      const amt = roundTo(returns > 0 && i === 0 ? returns * rng.range(0.4, 0.9) : rng.range(8_000, 120_000), 500);
      withdrawn += amt;
      const date = addDays(AS_OF, -rng.int(3, 160));
      addTxn({ investorId: d.inv.id, type: 'Withdrawal', amount: amt, date: date < d.firstDeposit ? addDays(d.firstDeposit, 20) : date, status: 'Completed', note: 'To registered bank account' });
    }
  }

  const tier: Tier = d.cat.kind === 'active' ? d.cat.tier : 'mid';
  const walletTarget =
    d.cat.kind === 'funded'
      ? roundTo(rng.range(30_000, 420_000), 100)
      : tier === 'whale'
        ? roundTo(rng.range(40_000, 900_000), 100)
        : roundTo(rng.range(500, tier === 'large' ? 160_000 : 40_000), 100);

  // Secondary trades settle through the wallet too (TRD-025 is the planted overspend, so it is left unfunded).
  const tradeNet = built.filter((t) => t.id !== 'TRD-025').reduce((a, t) => a + (t.buyerId === d.inv.id ? tradeCash(t) : 0) - (t.sellerId === d.inv.id ? tradeCash(t) : 0), 0);
  const outflow = [...allocated, ...pending].reduce((a, s) => a + s.amount, 0) + withdrawn + tradeNet;
  const needed = Math.max(5_000, outflow + walletTarget - returns);

  const parts = Math.min(6, Math.max(1, Math.round(needed / 400_000)) + rng.int(0, 2));
  let remaining = needed;
  const lastSubDate = mine.reduce((a, s) => (s.requestedOn > a ? s.requestedOn : a), d.firstDeposit);
  for (let i = 0; i < parts; i++) {
    const amt = i === parts - 1 ? remaining : roundTo((needed / parts) * rng.range(0.7, 1.3), 500);
    remaining -= amt;
    const span = Math.max(0, daysBetween(d.firstDeposit, lastSubDate) - 1);
    const date = i === 0 ? d.firstDeposit : addDays(d.firstDeposit, rng.int(0, span));
    addTxn({ investorId: d.inv.id, type: 'Top-up', amount: amt, date, status: 'Successful', note: rng.pick(['FPX online banking', 'DuitNow transfer', 'Bank transfer']) });
  }
}

// Failed top-ups (final status) and pending top-ups (excluded from failed counts).
const FAILED: [string, number, string, string][] = [
  ['INV-1007', 750_000, '2026-12-04', 'Bank rejected: payer name does not match account holder'],
  ['INV-1029', 48_000, '2026-11-29', 'FPX session timed out'],
  ['INV-1041', 120_000, '2026-11-24', 'Exceeded bank daily transfer limit'],
  ['INV-1089', 9_500, '2026-12-06', 'Insufficient funds at source bank'],
  ['INV-1091', 15_000, '2026-11-17', 'FPX session timed out'],
  ['INV-1013', 260_000, '2026-11-09', 'Exceeded bank daily transfer limit'],
  ['INV-1067', 30_000, '2026-10-28', 'Payment gateway error'],
  ['INV-1121', 5_000, '2026-10-13', 'Insufficient funds at source bank'],
  ['INV-1131', 75_000, '2026-12-05', 'Bank rejected: account type not supported'],
];
for (const [investorId, amount, date, note] of FAILED) addTxn({ investorId, type: 'Top-up', amount, date, status: 'Failed', note });
for (const [investorId, amount, date] of [
  ['INV-1035', 60_000, '2026-12-07'],
  ['INV-1101', 12_000, '2026-12-08'],
  ['INV-1131', 25_000, '2026-12-07'],
] as const) {
  addTxn({ investorId, type: 'Top-up', amount, date, status: 'Pending', note: 'Awaiting bank confirmation' });
}

// Account-behaviour signals for the Account alerts card (synthetic):
// money in and straight back out without investing, and one deposit far above an investor's usual size.
for (const [investorId, inAmt, inDate, outAmt, outDate] of [
  ['INV-1133', 180_000, '2026-11-21', 175_000, '2026-11-24'],
  ['INV-1125', 95_000, '2026-11-14', 95_000, '2026-11-17'],
] as const) {
  addTxn({ investorId, type: 'Top-up', amount: inAmt, date: inDate, status: 'Successful', note: 'FPX online banking' });
  addTxn({ investorId, type: 'Withdrawal', amount: outAmt, date: outDate, status: 'Completed', note: 'To registered bank account' });
}
addTxn({ investorId: 'INV-1059', type: 'Top-up', amount: 560_000, date: '2026-11-30', status: 'Successful', note: 'DuitNow transfer' });

// Anomalies for the Account alerts card (synthetic). The platform should have blocked most of these,
// so each one points to a control or ledger fault. The rules live in lib/selectors/activity.ts.
// Money moved before verification: KYC not done (INV-1157) and AML not done (INV-1151).
addTxn({ investorId: 'INV-1157', type: 'Top-up', amount: 20_000, date: '2026-12-02', status: 'Successful', note: 'FPX online banking' });
addTxn({ investorId: 'INV-1151', type: 'Top-up', amount: 50_000, date: '2026-12-05', status: 'Successful', note: 'DuitNow transfer' });
// Withdrawal two days after a bank-account change that is still pending review.
addTxn({ investorId: 'INV-1001', type: 'Withdrawal', amount: 120_000, date: '2026-12-05', status: 'Completed', note: 'To newly added bank account' });
// Withdrawal while the account is under review (also a week after a bank-account change).
addTxn({ investorId: 'INV-1007', type: 'Withdrawal', amount: 250_000, date: '2026-12-06', status: 'Completed', note: 'To newly added bank account' });
// Dormant since June, then a large top-up.
addTxn({ investorId: 'INV-1085', type: 'Top-up', amount: 150_000, date: '2026-12-07', status: 'Successful', note: 'Bank transfer' });

// Money-in channel: bank transfers are credited manually by the back office; FPX and DuitNow are automated.
for (const t of txns) {
  if (t.type !== 'Top-up') continue;
  if (t.status === 'Successful' && t.note === 'Bank transfer') {
    t.channel = 'Manual';
    t.note = 'Bank transfer, credited by back office';
  } else {
    t.channel = 'Investor';
  }
}

txns.sort((a, b) => (a.date < b.date ? -1 : 1));

// ---- Derived account status, issues and last activity ------------------------------------

const ISSUE_NOTES: Record<string, string[]> = {
  'INV-1007': ['High-value top-up failed (payer name mismatch). Source-of-funds check requested.'],
  'INV-1041': ['Repeated top-up failures due to bank transfer limit.'],
  'INV-1131': ['Top-up rejected: unsupported account type. Investor contacted 6 Dec.'],
};

for (const d of drafts) {
  const inv = d.inv;
  const hasCurrent = subs.some((s) => {
    const t = trancheById.get(s.trancheId)!;
    return s.investorId === inv.id && s.status === 'Allocated' && isCurrentTranche(t);
  });
  inv.accountStatus = hasCurrent
    ? 'Active'
    : inv.approvedOn
      ? 'Approved'
      : inv.amlCompletedOn
        ? 'Pending approval'
        : inv.onboardingStartedOn
          ? 'Onboarding'
          : 'Registered';
  if (inv.id === 'INV-1007') inv.accountStatus = 'Under review';

  const issues = [...(ISSUE_NOTES[inv.id] ?? [])];
  const age = daysBetween(inv.registeredOn, AS_OF);
  if (inv.kyc === 'Incomplete') issues.push(`KYC check not completed (${age} days since registration).`);
  if (inv.aml === 'Incomplete') issues.push(`AML verification incomplete (${age} days since registration).`);
  inv.issues = issues;

  const dates = [
    inv.registeredOn,
    inv.onboardingStartedOn,
    inv.kycCompletedOn,
    inv.amlCompletedOn,
    inv.approvedOn,
    ...subs.filter((s) => s.investorId === inv.id).map((s) => s.requestedOn),
    ...txns.filter((t) => t.investorId === inv.id && t.date <= AS_OF).map((t) => t.date),
    ...PROFILE_CHANGES.filter((c) => c.investorId === inv.id).map((c) => c.date),
  ].filter((x): x is string => !!x);
  inv.lastActivity = dates.reduce((a, b) => (b > a ? b : a));
}

export const INVESTORS: Investor[] = drafts.map((d) => d.inv);

/** Date each account was put under review (synthetic). Money movements or trades after it should have been blocked. */
export const UNDER_REVIEW_SINCE: Record<string, string> = { 'INV-1007': '2026-12-04' };
export const SUBSCRIPTIONS: Subscription[] = subs;
export const TRANSACTIONS: Transaction[] = txns;
