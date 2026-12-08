/*
 * Reconciliation checks for the synthetic dataset. Run with `npm run verify:data`.
 * Each check mirrors a data-consistency rule from the prototype brief.
 */
import { AS_OF, TREND_MONTHS, addDays, daysBetween } from '../src/data/asOf';
import { GOVERNANCE } from '../src/data/governance';
import { PROFILE_CHANGES } from '../src/data/profileChanges';
import { levelOf, riskProfileFor } from '../src/data/riskProfiles';
import { allActivity, investorExceptions } from '../src/lib/selectors/activity';
import { INVESTORS, REDEEM_IDS, SUBSCRIPTIONS, TARGETS, TRANSACTIONS, UNDER_REVIEW_SINCE } from '../src/data/investors';
import { ISSUERS } from '../src/data/issuers';
import { OBLIGATIONS } from '../src/data/obligations';
import { CYBER_RISKS, INCIDENTS } from '../src/data/tech';
import { DEFAULT_BANDS, DEFAULT_THRESHOLDS } from '../src/data/thresholds';
import { TRANCHES } from '../src/data/tranches';
import { buildAlerts } from '../src/lib/selectors/alerts';
import { allTrancheStats, closedPnl, monthlyRevenue, periodFinance } from '../src/lib/selectors/finance';
import { activeInvestors, allInvestorMetrics, bands, funnel, isKycIncomplete, isAmlIncomplete, verifiedInvestors } from '../src/lib/selectors/investors';
import { INVESTOR_CLASSES, PRODUCTS } from '../src/data/types';
import { manualCheck } from '../src/lib/selectors/checks';
import { govOpen, govOverdue, obligationOverdue } from '../src/lib/selectors/ops';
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
import { FEE_GROUPS, circulationByProduct, feesByMonth, revenueByProduct } from '../src/lib/selectors/fees';

const th = DEFAULT_THRESHOLDS;
let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
};

// Volumes required by the brief
check('8–12 issuers', ISSUERS.length >= 8 && ISSUERS.length <= 12, `${ISSUERS.length}`);
check('20–30 tranches', TRANCHES.length >= 20 && TRANCHES.length <= 30, `${TRANCHES.length}`);
check('Investor base matches the real scale (2,190 registered)', INVESTORS.length === TARGETS.registered, `${INVESTORS.length}`);
check('490 fully verified as at the reporting date', verifiedInvestors(AS_OF).length === TARGETS.verified, `${verifiedInvestors(AS_OF).length}`);
check('About 1,700 not fully verified', INVESTORS.length - verifiedInvestors(AS_OF).length === TARGETS.registered - TARGETS.verified);
{
  const matured = new Set(TRANCHES.filter((t) => t.stage === 'Matured').map((t) => t.id));
  const redeemed = new Set(SUBSCRIPTIONS.filter((s) => s.status === 'Allocated' && matured.has(s.trancheId)).map((s) => s.investorId));
  const ever = new Set(SUBSCRIPTIONS.filter((s) => s.status === 'Allocated').map((s) => s.investorId));
  const holdingNow = new Set(SUBSCRIPTIONS.filter((s) => s.status === 'Allocated' && !matured.has(s.trancheId) && TRANCHES.find((t) => t.id === s.trancheId)!.stage !== 'Upcoming').map((s) => s.investorId));
  check('119 investors fully redeemed from a matured tranche', redeemed.size === TARGETS.redeemed && [...redeemed].every((id) => REDEEM_IDS.has(id)), `${redeemed.size}`);
  check('About 70 redeemed investors rolled into a later tranche', Math.abs([...redeemed].filter((id) => holdingNow.has(id)).length - TARGETS.rolledOver) <= 3, `${[...redeemed].filter((id) => holdingNow.has(id)).length}`);
  check('About 200 or fewer investors ever subscribed (allocated)', ever.size <= 200 && ever.size >= 185, `${ever.size}`);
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
check('Funds allocated = Σ band amounts', bands(DEFAULT_BANDS).reduce((a, b) => a + b.amount, 0) === active.reduce((a, m) => a + m.current, 0));
check('Every band populated', bands(DEFAULT_BANDS).every((b) => b.count > 0), bands(DEFAULT_BANDS).map((b) => b.count).join('/'));
check('Current allocations sum = Σ allocated in closed, unmatured tranches',
  active.reduce((a, m) => a + m.current, 0) === stats.filter((s) => ['Closed', 'Issued / Settled'].includes(s.tranche.stage)).reduce((a, s) => a + s.successful, 0));
check('Only the planted overspend account has a negative wallet (INV-1095)', metrics.filter((m) => m.wallet < 0).map((m) => m.inv.id).join() === 'INV-1095', metrics.filter((m) => m.wallet < 0).map((m) => m.inv.id).join());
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
  okTopups.filter((t) => t.channel === 'Investor').reduce((a, t) => a + t.amount, 0) + okTopups.filter((t) => t.channel === 'Manual').reduce((a, t) => a + t.amount, 0)
  === metrics.reduce((a, m) => a + m.deposits, 0));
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
check('Risk rating is Pending exactly when KYC is done but AML screening is not finished', INVESTORS.every((i) => (riskProfileFor(i.id).level === 'Pending') === (!!i.kycCompletedOn && i.aml !== 'Completed')));
check('Rated investors follow the factor score', risks.filter((r) => r.level !== 'Pending' && r.level !== 'Not screened').every((r) => r.level === levelOf(r.factors)));
check('Only High risk needs review, and every High is pending or cleared', risks.every((r) => (r.level === 'High') === (r.review !== 'Not required')));

// Privacy: no investor names are held in the dashboard data
check('Investors carry ID and initials only (no name field)', INVESTORS.every((i) => !('name' in i) && /^[A-Z]{1,6}$/.test(i.initials)));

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
check('Issuer receipts never exceed the amount due', flows.every((f) => f.steps.every((x) => x.step.kind !== 'issuer' || x.received <= (x.step.amount ?? 0))));
const budgetSep = PNL.find((m) => m.month === '2026-09')!.budget;
check('P&L revenue budget is on the all-fee basis (≥ 2× distribution budget scale)', budgetSep.revenue === 260_000 && budgetSep.ebitda === budgetSep.revenue - budgetSep.opex, `Sep budget RM ${budgetSep.revenue}`);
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
  if (sum !== st.successful) check(`Holders by class sum to successful amount · ${t.id}`, false, `${sum} vs ${st.successful}`);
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
check('Trades net to zero: Σ holdings = successful amount on every allocated tranche', allTrancheStats(th).filter((x) => ['Closed', 'Issued / Settled', 'Matured'].includes(x.tranche.stage)).every((x) => [...holdersOf(x.tranche.id).values()].reduce((a, b) => a + b, 0) === x.successful));
check('Every negative wallet is flagged as Spend exceeds wallet', allInvestorMetrics().filter((m) => m.wallet < 0).every((m) => anomalies().overspend.some((x) => x.investorId === m.inv.id)));
check('Σ current holdings (all investors) = tokens in circulation', allInvestorMetrics().reduce((a, m) => a + m.current, 0) === circulationByProduct(th).reduce((a, p) => a + p.amount, 0));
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
check('Investor AUM tiles = Σ bands = Σ current holdings', bandNow.reduce((a, b) => a + b.amount, 0) === activeInvestors().reduce((a, m) => a + m.current, 0));
const who = whoInvests();
check('Who invests: every waffle adds up to 100 squares', who.every((w) => [w.amount, w.investors, ...w.tranches.flatMap((t) => [t.amount, t.investors])].every((v) => sharesOf(v).reduce((a, b) => a + b, 0) === 100)));
check('Who invests: issuer amount = Σ its tranches; unique investors ≤ Σ tranche investors', who.every((w) => w.totalAmount === w.tranches.reduce((a, t) => a + t.amount.reduce((x, y) => x + y, 0), 0) && w.totalInvestors <= w.tranches.reduce((a, t) => a + t.investors.reduce((x, y) => x + y, 0), 0)));
check('Who invests: Σ class investors = unique investors per issuer', who.every((w) => w.investors.reduce((a, b) => a + b, 0) === w.totalInvestors));
// Executive Overview.
const fyRows = feesByMonth(th, FY_MONTHS);
const ytdFees = feesIn(th, '2026-01-01', AS_OF);
check('Revenue vs target: Σ monthly bars = year-to-date revenue', Math.abs(fyRows.reduce((a, r) => a + (r.total as number), 0) - ytdFees) < 1);
check('Full-year target = Σ 12 monthly budgets; P&L months use the P&L budget', FY_MONTHS.length === 12 && FY_MONTHS.every((m) => { const p = PNL.find((r) => r.month === m); return revenueBudget(m) > 0 && (!p || p.budget.revenue === revenueBudget(m)); }));
check('By product: Σ product revenue = year-to-date revenue', Math.abs(revenueByProduct(th, '2026-01-01', AS_OF).reduce((a, p) => a + p.amount, 0) - ytdFees) < 1);
check('Trade cash recorded at price × face', TRADES.every((t) => tradeCash(t) === Math.round(t.face * t.pricePct / 100)));

// ---- Round 3: funnel steps, anomalies, Finance product filter and target ---------------------
check('Funnel is sequential: every ID at a step also reached the step before', fun.every((x, k) => !k || x.ids.every((id) => fun[k - 1].ids.includes(id))));
check('Funnel: Email verified ≤ Registered; Invested ≥ Holding now', fun[1].stage === 'Email verified' && fun[1].count <= fun[0].count && fun[6].stage === 'Invested' && fun[6].count >= fun[7].count, `${fun.map((x) => x.count).join('→')}`);
check('Unverified money movements never count as funnel progress', anomalies().unverified.every((m) => !fun[5].ids.includes(m.investorId)));
const an = anomalies();
const has = (xs: { investorId: string; item: string }[], id: string, item: string) => xs.some((m) => m.investorId === id && m.item === item);
check('Anomaly: money moved before verification finds INV-1157 and INV-1151', an.unverified.length === 2 && has(an.unverified, 'INV-1157', TRANSACTIONS.find((t) => t.investorId === 'INV-1157')!.id) && an.unverified.some((m) => m.investorId === 'INV-1151'));
check('Anomaly: activity while under review is only by accounts under review, on or after the review date', an.restricted.length > 0 && an.restricted.every((m) => UNDER_REVIEW_SINCE[m.investorId] && m.date >= UNDER_REVIEW_SINCE[m.investorId]));
check('Anomaly: spend exceeds wallet = TRD-025 by INV-1095', an.overspend.length === 1 && has(an.overspend, 'INV-1095', 'TRD-025-b'));
check('Anomaly: withdrawal after bank change finds INV-1001 and INV-1007', ['INV-1001', 'INV-1007'].every((id) => an.bankWithdraw.some((m) => m.investorId === id)) && an.bankWithdraw.every((m) => m.kind === 'out'));
check('Anomaly: dormant account spike finds INV-1085, and every hit had 120+ quiet days', an.dormant.some((m) => m.investorId === 'INV-1085') && an.dormant.every((m) => {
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
check('Exports carry IDs and initials only (no names, emails or phones)', [alx, acx].every((t) => t.rows.every((r) => r.every((c) => typeof c !== 'string' || !/@|\+?\d{3}[- ]?\d{3,4}[- ]?\d{4}/.test(c)))));
const xl = toXlsx(alx); const pdf = toPdf(acx);
check('Excel and PDF writers produce valid headers', xl[0] === 0x50 && xl[1] === 0x4b && String.fromCharCode(...pdf.slice(0, 5)) === '%PDF-' && exportBytes(alx, 'csv').length > 0);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
