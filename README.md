# KLDX Management Dashboard: prototype

A clickable frontend prototype of an executive management dashboard for the KLDX CEO and Senior Management Team.

> **Prototype using synthetic demonstration data. Not connected to KLDX production systems.**
> All investor, issuer, policy, application and incident names are fictional. No figure represents real KLDX performance.

## Run it

```bash
npm install
npm run dev            # http://localhost:5173
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run typecheck` | Strict TypeScript check |
| `npm run build` | Production build to `dist/` |
| `npm run build:single` | Single self-contained HTML file in `dist-single/` (for sharing) |
| `npm run verify:data` | 136 reconciliation checks on the synthetic dataset |
| `npm run smoke` | 93 browser checks (including phone-width checks): header search, download menu (CSV / Excel / PDF), list pages, risk popover, Subscription progress groups / sort / product filter, period control, Overview → Investor Operations hand-off, revenue vs target and by-product toggle, drop-off waterfall, activity and alert tabs, upcoming payments filter, Issuers investor panels, sidebar labels, Finance pipeline and payment recording, governance update (needs `npm run dev` running and a Chromium; set `CHROME_PATH`) |

No backend, database, login, API key or external service is required. Fonts load from Google Fonts. If they are unavailable, the app falls back to system fonts.

## Stack

React 18 · TypeScript (strict) · Vite · Tailwind CSS · Recharts · lucide-react. State is held in React context with a reducer (`src/state/AppState.tsx`), covering role, reporting period, thresholds, investor bands, governance edits, drawers, modals and toasts. Page filters live in route parameters, so clicking a KPI opens the target page already filtered.

## Pages

Each page shows at most four KPI cards. Supporting detail sits behind the (i) icon on each card.

1. **Executive Overview**: three headline cards (Total subscriptions, Revenue from all fee types, Fully verified investors) with sparklines, **Subscription progress** as an executive summary rather than a table: one bar per live tranche with a verdict (Oversubscribed / On pace / Close call / At risk) and a straight-line *expected at close* estimate, plus a one-line note of upcoming tranches. Closed tranches are not shown here. Hovering shows more detail; clicking opens the tranche in Investor Operations' full table (no drawer). The estimate is raised + average daily pace × days left; it flatters tranches that had an early rush, so it is labelled as an estimate, an investor snapshot donut (active / approved but not invested / not yet verified), the next three issuer milestones, and the top three priority decisions. A **Revenue vs target** panel (monthly revenue against the P&L budget, with a year-to-date bar, target tick and straight-line forecast) and a **By product** donut (revenue or tokens in circulation) sit under the headline cards.
2. **Finance** (the money view):
   - Headline cards: Total subscriptions · Revenue (all fee types) · Success rate · Due to investors in 30 days (with any issuer shortfall).
   - **Tranche pipeline** as chevrons with tranche names; hover a name for its details, click a stage to filter the table.
   - **Revenue by fee type**: monthly bars (amount or share %) and a 2026 total per fee type, with a product filter (All, Investment notes, Bond / sukuk, Equity, Funds) and a dashed monthly revenue target (the P&L budget). The target shows for All products only, because the budget is company-wide.
   - **Tranche position**: one row per tranche with Funding (in plain words: not open yet / subscribed so far / raised), **KLDX fees** (our revenue: earned, and anything still owed with its due date), **Issuer payment due** (profit or principal the issuer owes investors, which KLDX passes through), **Due to pay out** (release to the issuer or investor payouts) and a plain **Next action**. Colours: red overdue, amber due within 10 days, grey later, green settled.
   - Expanding a tranche shows its **payment schedule**, sorted by due date, with direction labels (Issuer → KLDX, KLDX → investors, KLDX → issuer, Fee). Tick Done when a line is settled in full (no bank ref or date); untick to reopen a line you ticked. **Prototype: records are kept in the browser only and reset on reload.**
   - **Company P&L**: upload box (not connected), month detail with reported revenue against the all-fee calculation, and a 12-month trend.
3. **Investor Operations**:
   - Headline cards: Total subscriptions and **Fully verified investors** (KYC and AML done, account approved), as on the Overview; Onboarding incomplete; Failed deposits.
   - First row: **Upcoming payments** (7 / 30 / 60 / 90 days, overdue pinned on top, with the issuer's funding status), a compact **Risk rating** (watchlist-based, not risk tolerance: Pending review, Low, Medium, High; the ring counts high-risk investors awaiting an enhanced review; clicking a level or the ring pops up up to six investors by ID and name, then "Show all in table") and the **Onboarding funnel** as a drop-off waterfall (Registered → Email verified → KYC → AML → Approved → Deposited → Invested → Holding now; sequential, opens on All investors). Each red bar is the people who stopped at that step; clicking it lists them.
   - Second row: **Recent activity** (tabs All, Subscriptions, Deposits, Withdrawals, Trading, Redemptions, Profile; profile changes name the field only, never the value) and **Account alerts** (tabs Anomalies, Surveillance, AML / KYC, Payments; most severe first). Anomalies are things the platform should have blocked or account-takeover patterns: money moved before verification, activity while under review, spend exceeding the wallet, withdrawal after a bank change, and a dormant account spike. Both show 6 rows per page with a pager, and have a download menu.
   - **Subscription progress**: one table with Product, opens/closes relative to today, target, raised, subscribers, progress and **After close** (cap allocation → mint → allocate → notify investors → profit payments → redeemed). Product is a coloured tag (fee palette, not status colours). A **Groups** menu shows or hides Current, Upcoming and Active (closed, not yet fully paid out), Notion-style, remembered in this browser only; hidden groups are listed under the table with Show. Search by tranche or issuer, filter by product, and sort by Closes (default), Opens, Target, Raised % or Tranche (also by clicking those headers).
   - **Downloads**: every download button is one icon with a menu of CSV, Excel (.xlsx) and PDF. All three are written in-house (`src/lib/export.ts`, no library): the xlsx is a minimal one-sheet workbook; the PDF is a plain A4 landscape table marked "Synthetic data". Exports cover all rows in the current tab, period and filters, not just the visible page, and carry account ID and name, never contact fields.
   - **Layout** (chosen 15 Dec, option D): row 1 Onboarding funnel (wide) · Risk rating; row 2 Recent activity · Upcoming payments; row 3 Account alerts, full width.
   - **All investors** (name with account ID, searchable by either): sorted by what needs a manual check first, with a Notes column, filters by tranche and subscription status, and a download menu.
   - Panels that follow the period selector show the selected period in grey after the title; panels without it show the latest position (a line beside the selector says so, and each (i) repeats it). Investor information is always the latest snapshot. On the Executive Overview, By product revenue and the Revenue vs target month line follow the period.
   - Period dates are typed and shown day first (dd/mm/yyyy), whatever the browser's locale.
4. **Issuers**: **Investor AUM** (RM 1m or more vs below, with band bars and a Concentrated flag; this replaces Value bands on Investor Operations), **Subscription run-rate** (open tranches: required vs actual daily subscriptions), **Who invests** as people dots (one row per issuer; one block per tranche with one dot per investor, each investor type starting a fresh line, Sophisticated pale so Retail and Angel stand out; an "All" block counts unique people; sort by name, most tranches, biggest raise or most non-sophisticated; hover for the split by people and by money; two columns on wide screens; counts only, no IDs), **Investor profile** (counts by age, gender, state, net worth, income source, holding strategy, occupation, industry or investor type for fully verified, invested or all registered investors, plus the referral list), then the 30/60/90-day timeline and obligations table.
5. **Technology**: incidents, top five risks with a linked risk matrix, resilience measures.
6. **Governance**: My Actions, CEO & SMT, Board, Policies & applications, All.

Detail drawers open on a single "Issue / Next / Blocked" line and the key facts. Everything else is folded into sections you expand on demand. Governance editing sits behind the **Update** button.

Synthetic data is marked once, by the badge in the top bar. Definitions and caveats live in the metric dictionary (book icon) and in the (i) tooltips.

## Data model (`src/data`)

- Fixed reporting date: **31 Dec 2026, 08:30 MYT** (`asOf.ts`). Financial year: January to December.
- `tranches.ts`: 18 tranches. The applicable KLDX fee rate is stored on each tranche.
- `csvInvestors.ts` / `csvPeople.ts`: the 1,861 investors from the database export (synthetic; see AGENTS.md for the import and the money mapping). `subscriptionPlan.ts` splits each investor's money across tranches; `investors.ts` builds subscriptions, wallet transactions (ending at each investor's database balance) and secondary trades. Tranche targets are derived from what was raised, so every figure reconciles.
- `pnl.ts`: company-level operating cost lines and budget. **P&L revenue is not stored.** The Finance P&L uses all fees earned in the month. The synthetic revenue budget is scaled to the all-fee level and to the imported investor book (4.7× the original distribution-only budget), so "% of target" is illustrative only. P&L rows run to December 2026, which is closed with actuals. Costs are never allocated to tranches, so no tranche profit is shown.
- `tradeRows.ts` / `trades.ts`: 25 synthetic secondary-market trades (Aug–Dec 2026) between investor IDs, built so sellers always hold what they sell; `linkedAccounts.ts`: two groups of linked investor IDs (shared device, shared bank account). Holdings = allocated subscriptions + bought − sold; trades net to zero per tranche. Surveillance alerts are derived from these. TRD-025 is a planted anomaly (the buyer's wallet goes below zero).
- Anomalies are planted as a few synthetic transactions (see the comment in `investors.ts`); `UNDER_REVIEW_SINCE` dates the account under review. `emailVerifiedOn` is synthetic.
- `allocations.ts`: hand-written post-close workflow (confirm, mint, allocate, release).
- `lib/selectors/fees.ts`: fee model from the KLDX Fees & Charges schedule (standard fees) and the payment schedule. Assumptions to confirm with Finance:
  - profit is paid half-yearly from the issue date, with principal and the final period's profit at maturity;
  - application (RM 50,000) and legal DD (RM 30,000) are invoiced per project two months before a tranche opens; initial and annual listing RM 25,000; custody 0.1% a year of tokens in circulation, invoiced quarterly in arrears; profit distribution 0.5% and investor service fee 1% of profit (never principal); delisting 1% at every delisting including maturity;
  - distribution and service fees are deducted at source; other fees are invoiced on 30-day terms;
  - small transaction fees (refund, transfer, trading) are not modelled; the investor subscription fee is waived.
- `obligations.ts`, `tech.ts`, `governance.ts`: obligations, incidents, cyber risks, resilience measures and governance items.
- `thresholds.ts`: illustrative alert thresholds and investor bands. These are fixed demo values, not KLDX policy.
- `dictionary.ts`: metric dictionary. Source systems and owners are marked *To be confirmed*.

All KPIs, charts and tables are computed by pure selectors in `src/lib/selectors`. Alerts come from one shared model (`alerts.ts`) with severities Critical, High, Medium, Low and Informational.

Key rules:

- Distribution fee = successful (allocated) subscription × tranche fee rate. Pending, rejected and cancelled requests never count. **Revenue** on the Overview and Finance counts every fee type, not only the distribution fee.
- Open questions: whether recording a release should move a tranche from Closed to Issued, and saving/sharing recorded payments (next step; it needs the dashboard shared with named people rather than anyone with the link).
- A current holder holds tokens (allocations ± trades) in at least one tranche that has closed and not matured.
- Verification runs KYC, then AML screening. AML Incomplete counts records that have passed KYC, so a record is never counted under both.
- Products: investment notes (most tranches), bonds / sukuk, equity and funds. Secondary trading is trading of these, not a product. The synthetic non-note tranches reuse the note cash-flow model (profit and maturity), which is a simplification.

## Access

There is one view. Since 15 Dec 2026 investors are shown by **account ID and full name** (e.g. `79702 · Irfan Goh 1116`), on screen and in downloads, at the product owner's request (the names are synthetic). Contact and identity fields (email, phone, IC number, address, date of birth) are never imported. Before real data is connected, revisit this: a leaked page or export would link people to their holdings, so restrict who can open the dashboard and consider ID-only exports.

## Header controls

- **Period:** pick a month (October 2025 to October 2026) or *Year to date*. The start and end dates beside it are always editable; changing them sets a custom range.
- **Search:** type in the field at the top right (or press Ctrl/⌘K). Matching tranches, issuers, investors, incidents, policies and obligations drop down under the field.
- **Bell:** notifications grouped as Overdue, This week and Watching.

## Connecting to production later (not implemented)

None of these integrations exist. A production build would need:

1. **A server-side API** that replaces `src/data/*`. The selector inputs (tranches, subscriptions, transactions, P&L lines, obligations, incidents, risks, governance items) are the natural API contracts.
2. **Server-side access control** for who may open the dashboard, plus audit logging of access to investor records.
3. **Source mappings to agree with KLDX:** subscription ledger, wallet/payment ledger, eKYC and AML screening feeds, general ledger for month-end P&L, the obligations register, ITSM/incident tooling, the risk register and the governance tracker.
4. **Formally agreed thresholds, revenue-recognition policy and metric owners**, replacing the demo values and the *To be confirmed* placeholders.
5. **Audited write paths** for governance updates (currently held in browser memory), and server-generated, logged exports.
