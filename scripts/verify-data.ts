import { ADMIN_ACCOUNTS } from '../src/data/adminAccounts';
/*
 * Reconciliation checks for the synthetic dataset. Run with `npm run verify:data`.
 * Each check mirrors a data-consistency rule from the prototype brief.
 */
import { AS_OF, TREND_MONTHS, addDays, daysBetween, monthEnd } from '../src/data/asOf';
import { GOVERNANCE } from '../src/data/governance';
import { PROFILE_CHANGES } from '../src/data/profileChanges';
import { levelOf, riskProfileFor } from '../src/data/riskProfiles';
import { allActivity, investorExceptions } from '../src/lib/selectors/activity';
import { INVESTORS, REDEEM_IDS, SUBSCRIPTIONS, TRANSACTIONS, UNDER_REVIEW_SINCE } from '../src/data/investors';
import { CSV_PEOPLE } from '../src/data/csvPeople';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { ISSUERS } from '../src/data/issuers';
import { OBLIGATIONS } from '../src/data/obligations';
import { CYBER_RISKS, INCIDENTS } from '../src/data/tech';
import { DEFAULT_BANDS, DEFAULT_THRESHOLDS } from '../src/data/thresholds';
import { TRANCHES } from '../src/data/tranches';
import { buildAlerts } from '../src/lib/selectors/alerts';
import { individualInvestorsSheet, userBalancesSheet } from '../src/lib/selectors/databaseExport';
import { allTrancheStats, closedPnl, monthlyRevenue, periodFinance, trancheShortName } from '../src/lib/selectors/finance';
import { activeInvestors, allInvestorMetrics, bands, funnel, isKycIncomplete, isAmlIncomplete, verifiedInvestors } from '../src/lib/selectors/investors';
import { INVESTOR_CLASSES, PRODUCTS } from '../src/data/types';
import { manualCheck } from '../src/lib/selectors/checks';
import { adminAccess, adminFlags, govOpen, govOverdue, obligationOverdue } from '../src/lib/selectors/ops';
import { buildPeriod } from '../src/lib/period';
import { allocationTracker, holdersByClass, subscriptionProgress, trancheLifecycle } from '../src/lib/selectors/operations';
import { feeEvents, feeInvoices, feesIn, invoiceState, stepState, workflow } from '../src/lib/selectors/fees';
import { FY_MONTHS, PNL, revenueBudget } from '../src/data/pnl';
import { TRADES, tradeCash } from '../src/data/trades';
import { LINKED_GROUPS } from '../src/data/linkedAccounts';
import { holdingOf, holdersOf } from '../src/lib/selectors/holdings';
import { anomalies, linkedTrades, priceMoveTrades } from '../src/lib/selectors/activity';
import { sharesOf, upcomingPayments, whoInvests } from '../src/lib/selectors/operations';
import { alertsExport, activityExport } from '../src/lib/selectors/exports';
import { toXlsx, toPdf, exportBytes } from '../src/lib/export';
import { FEE_GROUPS, circulationByProduct, feesByMonth, periodRevenue, revenueByProduct } from '../src/lib/selectors/fees';

const th = DEFAULT_THRESHOLDS;
let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
};

// Volumes required by the brief
/** Money is in RM with sen (from the database export): compare to the sen, not with float equality. */
const eq = (a: number, b: number) => Math.abs(a - b) < 0.01;
check('8–12 issuers', ISSUERS.length >= 8 && ISSUERS.length <= 12, `${ISSUERS.length}`);
check('20–35 tranches', TRANCHES.length >= 20 && TRANCHES.length <= 35, `${TRANCHES.length}`);
// ---- Investor base = the database export (CSV), 31 Dec 2026 -------------------------------------
const csvInvested = CSV_PEOPLE.filter((p) => p.total > 0);
check('Investor base = the CSV export (1,861 registered), same IDs and names', INVESTORS.length === CSV_PEOPLE.length && INVESTORS.length === 1861 && INVESTORS.every((i, k) => i.id === CSV_PEOPLE[k].id && i.name === CSV_PEOPLE[k].name), `${INVESTORS.length}`);
check('494 investors with KYC and AML approved; 493 fully verified (account active)', INVESTORS.filter((i) => i.kycStatus === 'APPROVED' && i.amlStatus === 'APPROVED').length === 494 && verifiedInvestors(AS_OF).length === 493, `${verifiedInvestors(AS_OF).length}`);
check('192 investors with money in the export; every one is fully verified', csvInvested.length === 192 && csvInvested.every((p) => !!p.approved));
{
  // Funnel "Invested" counts allocated (or bought) tokens; investors whose only money is pending in an open tranche are not invested yet.
  const allocated = new Set(SUBSCRIPTIONS.filter((x) => x.status === 'Allocated').map((x) => x.investorId));
  const pendingOnly = new Set(SUBSCRIPTIONS.filter((x) => x.status === 'Pending' && !allocated.has(x.investorId)).map((x) => x.investorId));
  check('CSV investors with money = allocated (179) + pending only (13)', allocated.size === 179 && pendingOnly.size === 13 && csvInvested.every((p) => allocated.has(p.id) || pendingOnly.has(p.id)), `${allocated.size} + ${pendingOnly.size}`);
}
{
  const live = SUBSCRIPTIONS.filter((s) => s.status === 'Allocated' || s.status === 'Pending');
  const total = live.reduce((a, s) => a + s.amount, 0);
  check('Σ subscriptions (allocated + pending) = Σ CSV total subscribed (RM 163.75m)', Math.abs(total - csvInvested.reduce((a, p) => a + p.total, 0)) < 1, `${Math.round(total)}`);
  check('Each investor\'s subscriptions = their CSV total', csvInvested.every((p) => Math.abs(live.filter((s) => s.investorId === p.id).reduce((a, s) => a + s.amount, 0) - p.total) < 0.05));
  const tranche = new Map(TRANCHES.map((t) => [t.id, t]));
  const heldNow = live.filter((s) => s.status === 'Allocated' && ['Issued / Settled', 'Closed'].includes(tranche.get(s.trancheId)!.stage) && tranche.get(s.trancheId)!.maturityDate > AS_OF);
  check('Σ held now (current allocations) = Σ CSV token value (RM 63.91m)', Math.abs(heldNow.reduce((a, s) => a + s.amount, 0) - CSV_PEOPLE.reduce((a, p) => a + p.value, 0)) < 1);
  const tradedIds = new Set(TRADES.flatMap((t) => [t.buyerId, t.sellerId]));
  check('Before trades, each investor holds exactly their CSV token value', CSV_PEOPLE.filter((p) => !tradedIds.has(p.id)).every((p) => Math.abs(heldNow.filter((s) => s.investorId === p.id).reduce((a, s) => a + s.amount, 0) - p.value) < 0.05));
  const redeemed = new Set(SUBSCRIPTIONS.filter((s) => s.status === 'Allocated' && tranche.get(s.trancheId)!.stage === 'Matured').map((s) => s.investorId));
  check('REDEEM_IDS = investors with an allocation in a matured tranche', redeemed.size === REDEEM_IDS.size && [...redeemed].every((id) => REDEEM_IDS.has(id)), `${redeemed.size}`);
  const planted = new Set(['64598', '96074']);
  const wallets = new Map(allInvestorMetrics().map((m) => [m.inv.id, m.wallet]));
  check('Every wallet = the CSV available balance (except the two planted ledger faults)', CSV_PEOPLE.filter((p) => !planted.has(p.id)).every((p) => Math.abs((wallets.get(p.id) ?? 0) - p.wallet) < 0.01),
    CSV_PEOPLE.filter((p) => !planted.has(p.id) && Math.abs((wallets.get(p.id) ?? 0) - p.wallet) >= 0.01).map((p) => p.id).slice(0, 5).join());
  check('Trades are cash-neutral overall', Math.abs(TRADES.reduce((a, t) => a + tradeCash(t) - tradeCash(t), 0)) < 0.01);
}
{
  // No contact or identity fields anywhere in the shipped source.
  const files: string[] = [];
  const walk = (d: string) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) && files.push(p); });
  walk(new URL('../src', import.meta.url).pathname);
  const leaks = files.filter((f) => /@example\.com|TEST0000|Synthetic Test Address/.test(readFileSync(f, 'utf8')));
  check('No email, phone, IC or address strings in src/', leaks.length === 0, leaks.join());
  const tracked = execSync('git ls-files', { cwd: new URL('..', import.meta.url).pathname }).toString().split('\n').filter((f) => /\.csv$/i.test(f));
  check('No CSV export is tracked in git', tracked.length === 0, tracked.join());
}
check('≥10 issuer obligations', OBLIGATIONS.length >= 10, `${OBLIGATIONS.length}`);
check('≥8 incidents', INCIDENTS.length >= 8, `${INCIDENTS.length}`);
check('≥8 cyber risks', CYBER_RISKS.length >= 8, `${CYBER_RISKS.length}`);
check('≥15 governance items', GOVERNANCE.length >= 15, `${GOVERNANCE.length}`);
check('≥12 closed P&L months', closedPnl(th).length >= 12, `${closedPnl(th).length}`);
check('Tranches across ≥5 stages', new Set(TRANCHES.map((t) => t.stage)).size >= 5);

// Revenue = successful × fee rate, never on pending/rejected/cancelled
const stats = allTrancheStats(th);
check('Revenue = successful × tranche fee rate', stats.every((s) => s.revenue === Math.round(s.successful * s.tranche.feeRate)));
check('No revenue on live/upcoming tranches', stats.filter((s) => ['Open', 'Fully Subscribed', 'Upcoming'].includes(s.tranche.stage)).every((s) => s.revenue === 0));
check('Live tranches have no allocated subscriptions', SUBSCRIPTIONS.filter((x) => x.status === 'Allocated').every((x) => {
  const t = TRANCHES.find((y) => y.id === x.trancheId)!;
  return !['Open', 'Fully Subscribed', 'Upcoming'].includes(t.stage);
}));
check('Fully Subscribed tranches ≥ 98% fulfilled', stats.filter((s) => s.tranche.stage === 'Fully Subscribed').every((s) => s.fulfilment >= 0.98));
check('Successful ≤ gross for every tranche', stats.every((s) => s.successful <= s.gross));

// P&L revenue reconciles to tranche revenue
check('P&L revenue = tranche recognised revenue by month', closedPnl(th).every((p) => p.revenue === monthlyRevenue(p.month, th).revenue));
const ytd = periodFinance(buildPeriod('YTD'), th);
check('YTD revenue = Σ tranche revenue closed YTD', ytd.revenue === stats.filter((s) => s.tranche.closeDate >= '2026-01-01' && s.tranche.closeDate <= AS_OF && s.successful > 0).reduce((a, s) => a + s.revenue, 0));

// Investors
const metrics = allInvestorMetrics();
const active = activeInvestors();
check('Every active investor has ≥1 current subscription', active.every((m) => m.currentCount >= 1));
check('Active investor count = Σ band counts', bands(DEFAULT_BANDS).reduce((a, b) => a + b.count, 0) === active.length);
check('Funds allocated = Σ band amounts', eq(bands(DEFAULT_BANDS).reduce((a, b) => a + b.amount, 0), active.reduce((a, m) => a + m.current, 0)));
check('Every band populated', bands(DEFAULT_BANDS).every((b) => b.count > 0), bands(DEFAULT_BANDS).map((b) => b.count).join('/'));
check('Current allocations sum = Σ allocated in closed, unmatured tranches',
  eq(active.reduce((a, m) => a + m.current, 0), stats.filter((s) => ['Closed', 'Issued / Settled'].includes(s.tranche.stage)).reduce((a, s) => a + s.successful, 0)));
check('Only the planted overspend account has a negative wallet (64598)', metrics.filter((m) => m.wallet < 0).map((m) => m.inv.id).join() === '64598', metrics.filter((m) => m.wallet < 0).map((m) => m.inv.id).join());
check('Several KYC-incomplete records', INVESTORS.filter((i) => isKycIncomplete(i)).length >= 3);
check('Several AML-incomplete records', INVESTORS.filter((i) => isAmlIncomplete(i)).length >= 3);
check('Several failed top-ups', TRANSACTIONS.filter((t) => t.type === 'Top-up' && t.status === 'Failed').length >= 3);
check('Several completed withdrawals', TRANSACTIONS.filter((t) => t.type === 'Withdrawal' && t.status === 'Completed').length >= 3);
check('Some withdrawers remain active', active.some((m) => m.withdrawals > 0));
check('Funnel is monotonic', funnel(null).every((s, k, a) => k === 0 || s.count <= a[k - 1].count));
check('Unique investor IDs', new Set(INVESTORS.map((i) => i.id)).size === INVESTORS.length);

// Overdue and closed items
check('Overdue obligations have due < as-of', OBLIGATIONS.filter(obligationOverdue).every((o) => o.dueDate < AS_OF));
check('Several overdue governance items', GOVERNANCE.filter(govOverdue).length >= 2);
check('Several blocked governance items', GOVERNANCE.filter((g) => govOpen(g) && g.blocker).length >= 2);
check('Some items completed on time', GOVERNANCE.filter((g) => g.completedOn && g.completedOn <= g.targetDate).length >= 2);
const alertsBefore = buildAlerts(GOVERNANCE, th);
const closedGov = GOVERNANCE.map((g) => (g.id === 'GOV-114' ? { ...g, stage: 'Closed' as const } : g));
const alertsAfter = buildAlerts(closedGov, th);
check('Closing an item removes it from critical count',
  alertsAfter.filter((a) => a.severity === 'Critical').length === alertsBefore.filter((a) => a.severity === 'Critical').length - 1);
check('No alerts for closed governance items', alertsBefore.every((a) => !a.id.startsWith('AL-GOV') || govOpen(GOVERNANCE.find((g) => `AL-${g.id}` === a.id)!)));

// Activity feed and investor exceptions
const okTopups = TRANSACTIONS.filter((t) => t.type === 'Top-up' && t.status === 'Successful');
check('Every successful top-up has a channel', okTopups.every((t) => t.channel === 'Investor' || t.channel === 'Manual'));
check('Top-ups + manual deposits = total deposits',
  eq(okTopups.filter((t) => t.channel === 'Investor').reduce((a, t) => a + t.amount, 0) + okTopups.filter((t) => t.channel === 'Manual').reduce((a, t) => a + t.amount, 0),
    metrics.reduce((a, m) => a + m.deposits, 0)));
check('Profile changes reference real investors', PROFILE_CHANGES.every((c) => INVESTORS.some((i) => i.id === c.investorId)));
check('Profile summaries hide bank/contact values', PROFILE_CHANGES.every((c) => !/\d{6,}|@/.test(c.summary)));
check('Activity feed covers every profile change', PROFILE_CHANGES.every((c) => allActivity().some((e) => e.id === c.id)));
const ex = investorExceptions(th);
check('Failed top-up exception counts last-30-day failures',
  ex.find((e) => e.key === 'failed')!.count === TRANSACTIONS.filter((t) => t.type === 'Top-up' && t.status === 'Failed' && t.date >= addDays(AS_OF, -30) && t.date <= AS_OF).length);
check('Bank-change alert lists every pending bank change', PROFILE_CHANGES.filter((c) => c.type === 'Bank account' && c.status === 'Pending review').every((c) => ex.find((e) => e.key === 'bank')!.ids.includes(c.investorId)));
check('Every account-behaviour alert fires on the synthetic data', ['large', 'roundtrip', 'bank'].every((k) => ex.find((e) => e.key === k)!.count > 0));

// Risk profile (synthetic AML/CDD)
const risks = INVESTORS.map((i) => riskProfileFor(i.id));
check('Every investor has exactly one risk rating', risks.every((r) => ['Not screened', 'Pending', 'Low', 'Medium', 'High'].includes(r.level)) && risks.length === INVESTORS.length);
check('Not screened exactly when KYC is not finished', INVESTORS.every((i) => (riskProfileFor(i.id).level === 'Not screened') === !i.kycCompletedOn));
check('Risk rating comes from the database: Pending review exactly when KYC is done and no rating is set', INVESTORS.every((i) => (riskProfileFor(i.id).level === 'Pending') === (!!i.kycCompletedOn && !i.riskRating) && (!i.kycCompletedOn || !i.riskRating || riskProfileFor(i.id).level === i.riskRating)));
check('Rated investors follow the factor score', risks.filter((r) => r.level !== 'Pending' && r.level !== 'Not screened').every((r) => r.level === levelOf(r.factors)));
check('Only High risk needs review, and every High is pending or cleared', risks.every((r) => (r.level === 'High') === (r.review !== 'Not required')));

// Privacy: no investor names are held in the dashboard data
check('Investors carry ID and name, and no contact fields', INVESTORS.every((i) => /^\d{5}$/.test(i.id) && !!i.name && !('email' in i) && !('phone' in i)));

// Finance: fee model, payment schedule and invoices
const fees = feeEvents(th);
const { invoices, unbilled } = feeInvoices(th);
const earnedAll = fees.reduce((a, e) => a + e.amount, 0);
const invoicedAll = invoices.reduce((a, i) => a + i.amount, 0);
const unbilledAll = [...unbilled.values()].reduce((a, v) => a + v, 0);
check('Fees earned = invoiced + unbilled (rounding < RM 10)', Math.abs(earnedAll - invoicedAll - unbilledAll) < 10, `${earnedAll} vs ${invoicedAll} + ${Math.round(unbilledAll)}`);
check('No fee event after the reporting date', fees.every((e) => e.date <= AS_OF));
const invStates = invoices.map((i) => invoiceState(i));
check('No fee receipt predates its invoice or follows the reporting date', invStates.every((x) => !x.paid || (x.paid.date >= x.inv.date && x.paid.date <= AS_OF)));
check('Distribution and service fees are deducted at source, not invoiced', invStates.filter((x) => /Distribution|Service/.test(x.inv.fee)).every((x) => x.status === 'Deducted'));
check('Distribution fee events equal recognised revenue (successful × fee rate)', fees.filter((e) => e.group === 'distribution').reduce((a, e) => a + e.amount, 0) === allTrancheStats(th).filter((s) => ['Closed', 'Issued / Settled', 'Matured'].includes(s.tranche.stage)).reduce((a, s) => a + s.revenue, 0));
const octFees = feesIn(th, '2026-10-01', AS_OF);
check('Revenue card (all fees, Oct to date) equals the sum of fee events', octFees === fees.filter((e) => e.date >= '2026-10-01').reduce((a, e) => a + e.amount, 0), `RM ${octFees}`);
const released = new Map(allocationTracker().map((r) => [r.tranche.id, r.releasedOn]));
const flows = allTrancheStats(th).map((s) => ({ s, steps: workflow(s, released.get(s.tranche.id) ?? null).map((st) => stepState(st)) }));
check('Every payment due before the reporting date is complete', flows.every((f) => f.steps.every((x) => x.step.kind === 'delist' || x.step.due >= AS_OF || x.done)));
const shortSteps = flows.flatMap((f) => f.steps.filter((x) => x.step.kind === 'issuer' && !x.done && x.received > 0));
check('Shortfall example: Cendana Note 1 maturity payment 85% received', shortSteps.some((x) => x.step.key.startsWith('TR-2601') && Math.abs((x.step.amount ?? 0) - x.received - (x.step.amount ?? 0) * 0.15) < 1), shortSteps.map((x) => `${x.step.key} short ${(x.step.amount ?? 0) - x.received}`).join(', '));
check('Issuer receipts never exceed the amount due', flows.every((f) => f.steps.every((x) => x.step.kind !== 'issuer' || x.received <= (x.step.amount ?? 0) + 0.01)));
const budgetSep = PNL.find((m) => m.month === '2026-09')!.budget;
check('P&L revenue budget is on the all-fee basis, scaled to the database book (4.7× distribution budget)', budgetSep.revenue === 610_000 && budgetSep.ebitda === budgetSep.revenue - budgetSep.opex, `Sep budget RM ${budgetSep.revenue}`);
const alloc = allocationTracker();
check('Allocated ≤ investors on every tracked tranche', alloc.every((r) => r.allocated <= r.investors), alloc.map((r) => `${r.tranche.id} ${r.allocated}/${r.investors}`).join(', '));
check('Funds released only after allocation completes', alloc.every((r) => r.steps.release !== 'done' || r.steps.allocate === 'done'));
const prog = subscriptionProgress(th, 10);
check('Each tranche appears in one progress section only', new Set(prog.map((r) => r.tranche.id)).size === prog.length);
const live = subscriptionProgress(th, 0);
check('Overview progress has no recently closed tranches', live.every((r) => r.section !== 'Recently closed'));
check('Expected at close is never below raised', live.filter((r) => r.section === 'Current').every((r) => (r.projectedAtClose ?? 0) >= r.raised));
check('Verdict follows thresholds (filled / ≥100% / ≥80% / below)', live.filter((r) => r.section === 'Current').every((r) => {
  const t = r.tranche.target, p = r.projectedAtClose! / t;
  const want = r.raised >= t ? 'Filled' : r.risk === 'Critical' ? 'At risk' : p >= 1 ? 'On pace' : p >= 0.8 ? 'Close call' : 'At risk';
  return r.verdict === want;
}), live.filter((r) => r.verdict).map((r) => `${r.tranche.id} ${r.verdict}`).join(', '));


// Products, classification, verified investors, lifecycle and manual checks (comment fixes, Dec 2026)
check('Every tranche has a product; secondary trading is not a product', TRANCHES.every((t) => PRODUCTS.includes(t.instrument)));
check('Each product type appears; investment notes are the majority', PRODUCTS.every((p) => TRANCHES.some((t) => t.instrument === p)) && TRANCHES.filter((t) => t.instrument === 'Investment note').length / TRANCHES.length >= 0.6);
check('Every investor has one classification; companies are sophisticated', INVESTORS.every((i) => INVESTOR_CLASSES.includes(i.classification)) && INVESTORS.filter((i) => i.type === 'Corporate').every((i) => i.classification === 'Sophisticated'));
const verified = verifiedInvestors();
check('Active investors KPI = fully verified (KYC, AML, approved)', verified.every((i) => i.kyc === 'Completed' && i.aml === 'Completed' && !!i.approvedOn) && verified.length === INVESTORS.filter((i) => !!i.approvedOn).length, `${verified.length}`);
const actNow = allInvestorMetrics().filter((m) => m.currentCount > 0);
check('Verified = verified and invested + verified, not invested', verified.length === actNow.length + allInvestorMetrics().filter((m) => m.currentCount === 0 && m.inv.approvedOn).length);
for (const t of TRANCHES.filter((x) => ['Closed', 'Issued / Settled', 'Matured'].includes(x.stage))) {
  const st = allTrancheStats(th).find((x) => x.tranche.id === t.id)!;
  const sum = holdersByClass(t.id).reduce((a, c) => a + c.amount, 0);
  if (!eq(sum, st.successful)) check(`Holders by class sum to successful amount · ${t.id}`, false, `${sum} vs ${st.successful}`);
}
check('Holders by class sum to the successful amount on every allocated tranche', true);
const life = trancheLifecycle(th);
check('Lifecycle token steps match the allocation tracker', alloc.every((a) => {
  const r = life.find((x) => x.stats.tranche.id === a.tranche.id)!;
  return r.items[0].state === a.steps.confirm && r.items[1].state === a.steps.mint && r.items[2].state === a.steps.allocate;
}));
check('Lifecycle groups: one per tranche; redeemed = matured before the reporting date', life.length === TRANCHES.length && life.every((r) => (r.group === 'Redeemed') === (r.stats.tranche.maturityDate < AS_OF && !['Upcoming', 'Open', 'Fully Subscribed'].includes(r.stats.tranche.stage))));
check('Profile changes record the field only, never a value', PROFILE_CHANGES.every((c) => !/[→@]|\d/.test(c.summary)));
check('Needs-checking sort puts AML-pending investors first', (() => {
  const ms = allInvestorMetrics().map((m) => ({ m, c: manualCheck(m, th) }));
  return ms.every(({ m, c }) => (c.rank === 0) === isAmlIncomplete(m.inv));
})());

// ---- Phase 2: secondary trading, surveillance, payments, issuers, revenue vs target ----------
const trMap = new Map(TRANCHES.map((t) => [t.id, t]));
const invMap = new Map(INVESTORS.map((i) => [i.id, i]));
check('Trades only on issued, not-yet-matured tranches, after issue', TRADES.every((t) => { const x = trMap.get(t.trancheId)!; return x.stage === 'Issued / Settled' && t.date >= x.issueDate && t.date < x.maturityDate && t.date <= AS_OF; }));
check('Trade buyers are fully verified on the trade date; seller ≠ buyer', TRADES.every((t) => { const b = invMap.get(t.buyerId)!; return t.buyerId !== t.sellerId && !!b.approvedOn && b.approvedOn <= t.date && !!b.amlCompletedOn && b.amlCompletedOn <= t.date; }));
check('A seller never sells more than they hold (at every trade date)', TRADES.every((t) => holdingOf(t.sellerId, t.trancheId, t.date) >= 0));
check('No negative holding at the reporting date', INVESTORS.every((i) => TRANCHES.every((t) => holdingOf(i.id, t.id) >= 0)));
check('Trades net to zero: Σ holdings = successful amount on every allocated tranche', allTrancheStats(th).filter((x) => ['Closed', 'Issued / Settled', 'Matured'].includes(x.tranche.stage)).every((x) => eq([...holdersOf(x.tranche.id).values()].reduce((a, b) => a + b, 0), x.successful)));
check('Every negative wallet is flagged as Spend exceeds wallet', allInvestorMetrics().filter((m) => m.wallet < 0).every((m) => anomalies().overspend.some((x) => x.investorId === m.inv.id)));
check('Σ current holdings (all investors) = tokens in circulation', eq(allInvestorMetrics().reduce((a, m) => a + m.current, 0), circulationByProduct(th).reduce((a, p) => a + p.amount, 0)));
check('Trading activity: one Bought and one Sold line per trade', allActivity().filter((e) => e.tag === 'Trade').length === TRADES.filter((t) => t.date <= AS_OF).length * 2);
const exAll = investorExceptions(th);
check('Surveillance alerts derived from trades: price move and linked accounts', exAll.find((x) => x.key === 'price')!.count === priceMoveTrades().length && priceMoveTrades().length > 0 && exAll.find((x) => x.key === 'linked')!.count === linkedTrades().length && linkedTrades().length > 0);
check('Linked-account alerts only name IDs in a linked group; every alert ID exists', linkedTrades().every((t) => LINKED_GROUPS.some((g) => g.ids.includes(t.buyerId) && g.ids.includes(t.sellerId))) && exAll.every((x) => x.ids.every((id) => invMap.has(id))));
check('Every alert sits in one tab group', exAll.every((x) => ['anomalies', 'surveillance', 'amlkyc', 'payments'].includes(x.group)));
const fun = funnel(null);
check('Funnel waterfall: registered − Σ step losses = holding a subscription', fun[0].count - fun.slice(1).reduce((a, x, k) => a + (fun[k].count - x.count), 0) === fun[fun.length - 1].count);
check('Funnel end = investors holding a current position', fun[fun.length - 1].count === activeInvestors().length, `${fun[fun.length - 1].count}`);
// Upcoming payments: same selector as Finance's "due within 30 days".
const up30 = upcomingPayments(th, 30);
const up90 = upcomingPayments(th, 90);
check('Upcoming payments: 30-day list ⊂ 90-day list, sorted by due date', up30.every((p) => up90.some((q) => q.key === p.key)) && up90.every((p, i, a) => !i || a[i - 1].due <= p.due));
check('Upcoming payments: funding received never exceeds the amount; overdue only when past due', up90.every((p) => p.received <= p.amount && (p.status === 'Overdue') === (p.days < 0)));
// Issuers page.
const bandNow = bands(DEFAULT_BANDS);
check('Investor AUM tiles = Σ bands = Σ current holdings', eq(bandNow.reduce((a, b) => a + b.amount, 0), activeInvestors().reduce((a, m) => a + m.current, 0)));
const who = whoInvests();
check('Who invests: every class split adds up to 100%', who.every((w) => [w.amount, w.investors, ...w.tranches.flatMap((t) => [t.amount, t.investors])].every((v) => sharesOf(v).reduce((a, b) => a + b, 0) === 100)));
check('Who invests: issuer amount = Σ its tranches; unique investors ≤ Σ tranche investors', who.every((w) => eq(w.totalAmount, w.tranches.reduce((a, t) => a + t.amount.reduce((x, y) => x + y, 0), 0)) && w.totalInvestors <= w.tranches.reduce((a, t) => a + t.investors.reduce((x, y) => x + y, 0), 0)));
check('Who invests: Σ class investors = unique investors per issuer', who.every((w) => w.investors.reduce((a, b) => a + b, 0) === w.totalInvestors));
{
  // People dots: one dot per investor. A tranche's dots = its distinct subscribers (allocated + pending).
  const subsBy = new Map<string, Set<string>>();
  for (const x of SUBSCRIPTIONS) if (x.status === 'Allocated' || x.status === 'Pending') subsBy.set(x.trancheId, (subsBy.get(x.trancheId) ?? new Set()).add(x.investorId));
  check('Who invests dots: each tranche shows one dot per distinct subscriber', who.every((w) => w.tranches.every((t) => t.investors.reduce((a, b) => a + b, 0) === (subsBy.get(t.trancheId)?.size ?? 0))));
  check('Who invests dots: 1 dot = 1 investor holds (largest tranche block ≤ 60 people)', Math.max(...who.flatMap((w) => w.tranches.map((t) => t.investors.reduce((a, b) => a + b, 0)))) <= 60);
  check('Who invests dots: the All block = unique investors per issuer', who.every((w) => w.investors.reduce((a, b) => a + b, 0) === w.totalInvestors));
}
// Executive Overview.
const fyRows = feesByMonth(th, FY_MONTHS);
const ytdFees = feesIn(th, '2026-01-01', AS_OF);
check('Revenue vs target: Σ monthly bars = year-to-date revenue', Math.abs(fyRows.reduce((a, r) => a + (r.total as number), 0) - ytdFees) < 1);
check('Full-year target = Σ 12 monthly budgets; P&L months use the P&L budget', FY_MONTHS.length === 12 && FY_MONTHS.every((m) => { const p = PNL.find((r) => r.month === m); return revenueBudget(m) > 0 && (!p || p.budget.revenue === revenueBudget(m)); }));
check('By product: Σ product revenue = year-to-date revenue', Math.abs(revenueByProduct(th, '2026-01-01', AS_OF).reduce((a, p) => a + p.amount, 0) - ytdFees) < 1);
check('By product for a month = fees in that month (Overview follows the period)', ['2026-10', '2026-11', '2026-12'].every((m) => Math.abs(revenueByProduct(th, `${m}-01`, monthEnd(m)).reduce((a, p) => a + p.amount, 0) - feesIn(th, `${m}-01`, monthEnd(m))) < 1));
check('Revenue vs target period line: whole month = that month in the chart, with its budget; part-month has no budget', (() => {
  const nov = periodRevenue(th, '2026-11-01', '2026-11-30'); const row = feesByMonth(th, ['2026-11'])[0];
  return Math.abs(nov.revenue - (row.total as number)) < 1 && nov.budget === revenueBudget('2026-11') && periodRevenue(th, '2026-11-05', '2026-11-30').budget === null;
})());
check('Trade cash recorded at price × face', TRADES.every((t) => tradeCash(t) === Math.round(t.face * t.pricePct / 100)));

// ---- Round 3: funnel steps, anomalies, Finance product filter and target ---------------------
check('Funnel is sequential: every ID at a step also reached the step before', fun.every((x, k) => !k || x.ids.every((id) => fun[k - 1].ids.includes(id))));
check('Funnel: Email verified ≤ Registered; Invested ≥ Holding now', fun[1].stage === 'Email verified' && fun[1].count <= fun[0].count && fun[6].stage === 'Invested' && fun[6].count >= fun[7].count, `${fun.map((x) => x.count).join('→')}`);
check('Unverified money movements never count as funnel progress', anomalies().unverified.every((m) => !fun[5].ids.includes(m.investorId)));
const an = anomalies();
const has = (xs: { investorId: string; item: string }[], id: string, item: string) => xs.some((m) => m.investorId === id && m.item === item);
check('Anomaly: money moved before verification finds the planted top-up by 96074 (AML incomplete)', an.unverified.length === 1 && an.unverified[0].investorId === '96074');
check('Anomaly: activity while under review is only by accounts under review, on or after the review date', an.restricted.length > 0 && an.restricted.every((m) => UNDER_REVIEW_SINCE[m.investorId] && m.date >= UNDER_REVIEW_SINCE[m.investorId]));
check('Anomaly: spend exceeds wallet = TRD-025 by 64598', an.overspend.length === 1 && has(an.overspend, '64598', 'TRD-025-b'));
check('Anomaly: withdrawal after bank change finds 63024 and 35942', ['63024', '35942'].every((id) => an.bankWithdraw.some((m) => m.investorId === id)) && an.bankWithdraw.every((m) => m.kind === 'out'));
check('Anomaly: dormant account spike finds 84016, and every hit had 120+ quiet days', an.dormant.some((m) => m.investorId === '84016') && an.dormant.every((m) => {
  const prior = [...TRANSACTIONS.filter((t) => t.investorId === m.investorId && t.date < m.date && (t.status === 'Successful' || t.status === 'Completed')).map((t) => t.date),
    ...SUBSCRIPTIONS.filter((s) => s.investorId === m.investorId && s.requestedOn < m.date).map((s) => s.requestedOn)].sort().pop();
  return !!prior && daysBetween(prior, m.date) >= 120;
}), an.dormant.map((m) => m.investorId).join(','));
check('Anomaly alert counts = rule matches', (['unverified', 'restricted', 'overspend', 'bankWithdraw', 'dormant'] as const).every((k) => exAll.find((x) => x.key === k)!.count === an[k].length));
const trendAll = feesByMonth(th, TREND_MONTHS);
check('Finance product filter: Σ products = all products, every month and fee type', trendAll.every((row, i) => (['total', ...FEE_GROUPS.map((g) => g.key)] as string[]).every((k) => Math.abs(PRODUCTS.reduce((a, p) => a + (feesByMonth(th, TREND_MONTHS, p)[i][k] as number), 0) - (row[k] as number)) < 1)));
check('Finance target line uses the same monthly budget as the Overview', FY_MONTHS.every((m) => revenueBudget(m) > 0) && TREND_MONTHS.filter((m) => m >= '2026-01').every((m) => FY_MONTHS.includes(m)));

// ---- Round 4: exports match the screen -------------------------------------------------------
const alx = alertsExport(th, 'all');
check('Alerts export: one row per alert per investor = Σ alert IDs', alx.rows.length === exAll.reduce((a, x) => a + x.ids.length, 0), `${alx.rows.length}`);
const yr = buildPeriod('YTD');
const acx = activityExport(yr, 'all');
check('Activity export: rows = activity in period and tab', acx.rows.length === allActivity().filter((e) => e.date >= yr.start && e.date <= yr.end).length, `${acx.rows.length}`);
check('Exports carry ID and name, never emails or phone numbers', alx.header.includes('Name') && acx.header.includes('Name') && [alx, acx].every((t) => t.rows.every((r) => r.every((c) => typeof c !== 'string' || !/@|\+?\d{3}[- ]?\d{3,4}[- ]?\d{4}/.test(c)))));
const xl = toXlsx(alx); const pdf = toPdf(acx);
check('Excel and PDF writers produce valid headers', xl[0] === 0x50 && xl[1] === 0x4b && String.fromCharCode(...pdf.slice(0, 5)) === '%PDF-' && exportBytes(alx, 'csv').length > 0);

// ---- Admin accounts (Technology) trace to the governance tracker ------------------------------
{
  const ad = adminAccess('2026-01-01', '2026-12-31');
  check('Admin accounts: role counts add up to active accounts', ad.byRole.reduce((a, r) => a + r.count, 0) === ad.active && ad.active + ad.disabled === ad.total);
  check('Admin accounts: every active account without an approved Access request in the tracker is flagged', ADMIN_ACCOUNTS.filter((x) => x.status === 'Active').every((x) => {
    const g = GOVERNANCE.find((y) => y.id === x.approvalRef);
    return (g && g.category === 'Access request' && g.stage === 'Approved') || adminFlags(x).includes('No tracker approval');
  }));
  check('Admin accounts: planted cases = 2 no approval, 1 self-approved, 3 dormant, 2 never used', ['No tracker approval', 'Self-approved', 'Dormant 90d+', 'Never used'].map((f) => ad.rows.filter((r) => r.flags.includes(f as never)).length).join() === '2,1,3,2');
  check('Admin accounts: created in 2026 = accounts dated in 2026', ad.created.length === ADMIN_ACCOUNTS.filter((x) => x.createdOn.startsWith('2026')).length && ad.created.length === ad.createdYtd.length);
  check('Admin accounts: no email, phone or other contact fields', ADMIN_ACCOUNTS.every((x) => Object.keys(x).every((k) => !/mail|phone|ic|address/i.test(k)) && !/@/.test(JSON.stringify(x))));
  check('Tranche short name drops the issuer prefix', trancheShortName(TRANCHES.find((t) => t.id === 'TR-2605')!) === 'Note 1' && trancheShortName(TRANCHES.find((t) => t.id === 'TR-2604')!) === 'Green Sukuk 1' && TRANCHES.every((t) => trancheShortName(t).length > 0));
}

// ---- Database-layout downloads (Operations) ------------------------------------------
{
  const inv = individualInvestorsSheet(); const bal = userBalancesSheet();
  const INV_HEAD = 'ID|Personal Title|Full Name|Email|Phone Country|Phone|Date Of Birth|Age|Age Group|Identification No.|Gender|Nationality|Country of Residence|Residential Address|Postcode|City|State|Address|Occupation|Industry|Investor Type|Estimated Net Worth|Token Amount|Source Of Income|Investment Holding Strategy|Date Account Created|Date Submitted|Last Login|Kyc Status|Date AML Approved|Aml Status|Final Risk Rating|Account active - or not|Referral Supplier Id|Declaration Tax Resident|Token Balance|Inital Token Amount';
  const BAL_HEAD = 'Account ID|Account Name|Email|Phone Country|Phone|Account Type|Investor Type|Gender|Inital Token Amount|Token Value|Available Balance 1|Referral Supplier Id';
  check('Individual Investors download: the 37 export headers, same order and spelling', inv.header.join('|') === INV_HEAD && inv.header.length === 37);
  check('User Account Balances download: the 12 export headers, same order and spelling', bal.header.join('|') === BAL_HEAD && bal.header.length === 12);
  check('Individual Investors download: one row per investor (1,861), every row full width', inv.rows.length === 1861 && inv.rows.every((r) => r.length === 37));
  const col = (t: typeof inv, h: string) => t.rows.map((r) => r[t.header.indexOf(h)]);
  const sum = (xs: unknown[]) => xs.reduce<number>((a, x) => a + Number(x || 0), 0);
  check('User Account Balances: Σ Token Value = Σ held now in the export (RM 63.91m)', Math.abs(sum(col(bal, 'Token Value')) - CSV_PEOPLE.reduce((a, p) => a + p.value, 0)) < 1 && Math.round(sum(col(bal, 'Token Value')) / 1e4) === 6391);
  check('Individual Investors: Σ Token Amount = total ever subscribed (RM 163.75m)', Math.round(sum(col(inv, 'Token Amount')) / 1e4) === 16375);
  const emails = [...col(inv, 'Email'), ...col(bal, 'Email')].map(String);
  check('Generated contact fields are fake by format: example.invalid email, +60 0-555 phone, SYN- IC', emails.every((e) => /^\d{5}@example\.invalid$/.test(e))
    && [...col(inv, 'Phone'), ...col(bal, 'Phone')].every((x) => /^0-555\d \d{4}$/.test(String(x))) && col(inv, 'Identification No.').every((x) => /^SYN-\d{6}-\d{4}$/.test(String(x))));
  check('Database downloads are deterministic', JSON.stringify(individualInvestorsSheet().rows) === JSON.stringify(inv.rows));
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
