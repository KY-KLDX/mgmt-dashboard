# AGENTS.md: handover for coding agents (Codex, Claude, others)

Read this before changing anything. It records decisions made with the product owner that are **not obvious from the code**. Read `README.md` too: it describes the pages and the data model in more detail.

## What this is
A clickable **prototype** of the KLDX management dashboard (CEO / senior management, Finance, Operations).
- It runs on **fixed synthetic data**, reported as at **31 Dec 2026, 08:30 MYT**. The financial year runs January to December. October to December 2026 are closed months (31 Dec is month-end, so nothing is "to date").
- It has no backend, login or API.
- **Stack:** React 18 · TypeScript (strict, `noUnusedLocals`) · Vite 5 · Tailwind 3 with CSS-variable colour tokens (`src/index.css`, light and dark) · Recharts 2 · lucide-react.
- **State:** a React context and reducer in `src/state/AppState.tsx`. Page filters live in the URL hash.

## Commands (Node 20+)
| Command | What it does |
| --- | --- |
| `npm ci` | Install |
| `npm run dev` | Dev server on http://localhost:5173 |
| `npm run typecheck` | Strict TypeScript check (also covers `scripts/`) |
| `npm run verify:data` | 143 data-reconciliation checks. **Must pass.** |
| `npm run smoke` | 99 browser checks. Needs `npm run dev` running, and `CHROME_PATH` set to a local Chrome or Chromium binary (e.g. macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`). |
| `npm run build:single` | Builds one self-contained file, `dist-single/kldx-management.html`, to open or share. |

**Before every commit:** run `typecheck`, `verify:data` and `smoke`. Then check the changed page in light and dark mode at 1440px wide and at phone width (390px). The page must never scroll sideways; wide tables scroll inside their own card.

## Hard rules
1. **Privacy.** Investors are shown by **account ID and full name** (`79702 · Irfan Goh 1116`), on screen and in exports (decided 15 Dec 2026; names are synthetic). **Real** email, phone, IC / identification number, residential or postal address, postcode, date of birth or personal title are **never imported**: `scripts/import-investors.ts` drops them. Since 31 Dec the product owner wants the full database layout, so those columns exist with **generated fake values only** (`src/data/syntheticContact.ts`, fake by format: `<id>@example.invalid`, phone `+60 0-555x xxxx`, IC `SYN-YYMMDD-NNNN`, "Jalan Contoh" addresses). They are hidden in the investor table until ticked in Columns, and `verify:data` checks every value keeps its fake format. Do not commit the raw CSV exports. Revisit this rule before real data is connected; the dashboard link is public.
2. **Every figure comes from a pure selector** in `src/lib/selectors/*`, so totals reconcile across pages. When you add or change a figure, add a check to `scripts/verify-data.ts`.
3. **Synthetic data stays labelled.** Keep the "Synthetic data" badge, and never present a figure as real KLDX performance.
4. **Charts:** no dual-axis charts.
   - Use the colour tokens (`--series-*`, `--fee-*`, `--accent`, `--crit`, `--warn`, `--good`) rather than raw hex.
   - Any new categorical palette must pass a colour-blind validator in both light and dark. The fee palette is indigo, teal, soft violet, sand, blue, and it passed.
   - Status colours (red, amber, green) mean status only; never use them as series colours.
5. **UI consistency across Executive Overview, Operations and Finance:**
   - Reuse `Panel` (serif title with a plain icon), `HeroKpi` (KPI cards; tinted icon tiles **only** here), `StatusBadge`, and the table header style (sunken row, 11.5px semibold).
   - Comparison labels read "vs Nov 2026" (the month before the reporting month).
6. **Executive Overview is a summary.** Its subscription progress doesn't open drawers: hovering shows detail, and clicking goes to Operations. No operational tables belong on it.
7. **Operations** holds the operational detail: one subscription progress table that also tracks the steps after close (cap allocation → mint → allocate → notify → profit payments → redeemed). **Finance** is the money view.
8. **Period selector vs snapshot.** Investor information (table, funnel, verification, risk) is always the latest snapshot. Give every `Panel` a `scope`: `"period"` if the selector changes it, `"snapshot"` if not. **No pill tags** (decided 29 Dec): a period panel shows the selected period in quiet grey text after its title ("December 2026"); a snapshot panel shows nothing there. One line beside the period picker says the rest show the position on 31 Dec, and each panel's (i) says which it is. **Executive Overview follows the month where it makes sense:** By product → Revenue and the Revenue vs target month line follow it (the year chart stays, with the selected months highlighted); By product → "In circulation now", Subscription progress, Investor snapshot, milestones and decisions stay live. A filled tranche row says "target reached", not a second percentage.
9. **Verification is KYC then AML** (no CTOS). The investor table has **separate KYC and AML columns**, a **Waiting** column (the step an investor is stuck at and days since it started: KYC since KYC started, AML since KYC approved; there is no KYC expiry) and **Other checks**. Every column header explains itself on hover; Risk rating says it is the compliance (AML/watchlist) rating, not the investor's risk profile. The headline card is **"Fully verified investors"** (KYC and AML done, account approved). Investors who have not finished KYC are **"Not screened"** and are left out of the Risk rating card. Risk *rating* is watchlist-based; its Pending state is labelled **"Pending review"** (compliance has not yet set the rating).
10. **Profile changes** record the field that changed, never the old or new value.

## Finance page: agreed model and wording
- **Tranche position** has one row per tranche, with these columns (plus **Issuer**, its own column; clicking it filters to that issuer):
  - **Funding:** in plain words. "Not open yet · opens 3 Nov", "RM 1.84m subscribed of RM 4.0m (46%)" or "RM 3.80m raised of RM 4.0m (95%)". Never "requested".
  - **KLDX fees:** our revenue. Fees earned, plus anything an issuer still owes KLDX ("Owed RM 80,000 · application + DD · 20 days overdue").
  - **Issuer payment due:** profit or principal the issuer owes **investors**. KLDX receives it and passes it on, so it isn't our revenue.
  - **Due to pay out:** release of funds to the issuer, or investor payouts.
  - **Next action:** one plain sentence. Priority is overdue first, then shortfall, then due within 10 days. Within the same urgency, the larger amount comes first.
- **Tranche pipeline** stages use one blue ramp, light to deep, because the stages run in time order (status colours are not used there).
- **KPI cards** show their explanation in a hover/focus popover.
- **Colours:** red = overdue · amber = due within 10 days · grey = later · green = settled only (green never means "not urgent").
- **Expanded row:** shows the **payment schedule** only, sorted by due date. Items carry direction labels: `Issuer → KLDX`, `KLDX → investors`, `KLDX → issuer`, `Fee · …`.
- **Recording a payment (changed 29 Dec):** a **Done checkbox per line**. No bank ref or date is entered. Ticking settles the whole line (the rest of the issuer payment, every investor paid, the release or the invoice). Lines ticked in this browser can be unticked; lines settled in the synthetic history stay ticked. A line shows "Ticked … by …", and Undo is available. Risk: with no bank ref there is no reconciliation trail; revisit before real data.
- **Recorded payments are kept in the browser only for now,** and reset on reload. This must stay clearly labelled until real persistence exists.
- **Code locations:**
  - `src/pages/Finance.tsx`: the page;
  - `src/pages/FinanceTables.tsx`: the table, schedule and editing;
  - `src/pages/FinanceEdit.tsx`: turning edits into logged changes;
  - `src/lib/selectors/fees.ts`: the fee model and payment schedule.

## Fee model assumptions (to confirm with Finance; see README)
These follow the KLDX Fees & Charges schedule, using standard fees.
- **Profit timing:** profit is paid **half-yearly** from the issue date, with principal and the final period's profit at maturity.
- **Application (RM 50k) and legal DD (RM 30k):** charged per project, invoiced 2 months before a tranche opens.
- **Listing:** initial and annual listing RM 25k each.
- **Custody:** 0.1% a year of tokens in circulation, invoiced quarterly in arrears.
- **Profit distribution:** 0.5% of profit.
- **Investor service fee:** 1% of profit, never of principal.
- **Delisting:** 1% at every delisting, including maturity.
- **Deducted at source:** the distribution and service fees. Other fees are invoiced on 30-day terms.
- **Not modelled:** small transaction fees (refund, transfer, trading). The subscription fee is waived.
- **P&L revenue budget:** scaled to the all-fee level and to the imported investor book: 4.7× the original distribution-only budget (`src/data/pnl.ts`). It was set after seeing 2026 revenue, so "% of target" is illustrative only.

## Phase 2 additions (synthetic data model)
- **Secondary trading:** 25 planned trades in `src/data/tradeRows.ts` (Aug–Dec 2026). `investors.ts` builds `TRADES` from that plan so a seller never sells more than they hold (it may move a trade to another tranche the seller holds); `src/data/trades.ts` re-exports it. and `src/data/linkedAccounts.ts` (2 linked-account groups, by account ID).
- **Holdings** = allocated subscriptions + bought − sold (`src/lib/selectors/holdings.ts`). Trades net to zero per tranche, so tranche totals, fees and revenue don't move; current holders, value bands and AUM split do.
- **Surveillance alerts** are derived from the trades (price move > 8% vs the previous trade in that tranche; linked accounts trading with each other), never hand-written.
- **Upcoming payments** (Operations) and Finance's "due in 30 days" KPI share one selector, `upcomingPayments` in `operations.ts`.
- **Revenue target:** the P&L revenue budget, with P&L rows (costs and budget) to Dec 2026 in `src/data/pnl.ts` (synthetic; October to December closed, December with actuals). It is company-wide: Finance's Revenue by fee type shows the target line only for **All products** (there is no budget per product).
- **Onboarding funnel** (sequential; a step counts only if every earlier step was reached): Registered → Email verified → KYC → AML → Approved → Deposited → Invested (ever allocated or bought tokens; a top-up alone doesn't count) → Holding now. It opens on All investors. `emailVerifiedOn` is synthetic and derived without the PRNG.
- **Anomaly alerts** (group "Anomalies", rules in `activity.ts`, planted cases in `src/data/investors.ts` and TRD-025): money moved before verification, activity while under review (`UNDER_REVIEW_SINCE`), spend exceeds wallet (the only negative wallet, 64598, from TRD-025), withdrawal after bank change, dormant account spike (120+ days, RM 100k+).
- **Layout:** Investor Ops uses option D (see Round 4 below). Value bands moved to Issuers → Investor AUM (with the Concentrated badge). Issuers' pace panel is "Subscription run-rate"; Who invests is **people dots** (decided 21 Dec): one row per issuer, one block per tranche with one dot per investor, each investor type on a fresh line, Sophisticated pale, plus an "All" block of unique people; sortable; two columns from 1280px (reading top to bottom, then the next column).

## Investor data from the database export (15 Dec 2026, as at 31 Dec 2026)
The investor base comes from two Tableau exports supplied by the product owner (synthetic, modelled closely on the KLDX database): *Individual Investors* (1,861 rows) and *User Account Balances* (227 rows).
- **Import:** `npx tsx scripts/import-investors.ts <investors.csv> <balances.csv>` writes `src/data/csvInvestors.ts` (allowed fields only; categorical values as list indexes). `src/data/csvPeople.ts` decodes it and tidies onboarding dates so each step follows the one before (the export has AML approvals dated before account creation).
- **Statuses** come straight from the export: KYC (NEW / PENDING / REJECTED / APPROVED), AML (NEW / REJECTED / APPROVED), account active, and **Final Risk Rating** (the Risk rating card; no rating yet = Pending review; KYC not approved = Not screened). Fully verified = KYC and AML approved and account active (493). Investor type blank = "Not declared" (shown so; money splits treat it as Retail, but every investor with money declared a type).
- **Money mapping** (the product owner was unsure about the columns, so this is an assumption to confirm): *Inital Token Amount* = first subscription; **total ever subscribed = the larger of Token Amount, Inital Token Amount and Token Value** (RM 163.75m, 192 investors); *Token Value* = held now (RM 63.91m, 149 investors); *Available Balance 1* = wallet. *Token Balance* is ignored (mostly 0, a few negative).
- **Tranche split is synthetic** (`src/data/subscriptionPlan.ts`): each investor's subscriptions add up to their CSV total; what they hold in issued or closed, unmatured tranches equals their Token Value; the rest is in matured tranches, or, if they were approved too late for any matured tranche, pending in open tranches. Money only goes into tranches that closed at least 2 days after the investor's approval. **Tranche targets are derived** from what was raised ÷ the tranche's planned fill (`tranches.ts`); definitions are in `trancheSpecs.ts`.
- **Extra tranches** so the money has a home: 2023–2024 notes (TR-2303, TR-2403, TR-2404) and three short-tenor 2026 trade notes, already repaid (TR-2630 to TR-2632).
- **Wallets** are replayed in date order (`investors.ts`): a top-up arrives whenever money is needed, and the wallet ends at the export's available balance. Exceptions, both planted: 64598 (TRD-025 overspend) and 96074 (top-up while AML incomplete).
- **Still synthetic:** email-verified dates, deposits and withdrawals, secondary trades, linked accounts, profile changes, failed or pending top-ups and the planted alert cases (re-attached to CSV investors with a similar profile).
- **Revenue budget** is scaled to the new book: 4.7× the original distribution-only budget, subscriptions budget 2.5× (`src/data/pnl.ts`). December now has P&L actuals.
- **Investor profile** (Issuers): counts by age group, gender, state, residence, net worth, income source, holding strategy, occupation, industry and investor type, plus referrals. Selectors: `profileBreakdown`, `referrals` in `src/lib/selectors/investors.ts`.
- Trades change who holds what, so 155 investors hold tokens now (149 in the export) while the total held still equals Σ Token Value.
- **Invested** in the funnel is 182, not the export's 192. Of the 192 with money, 179 were allocated tokens and 13 only have money pending in open tranches (not invested yet; `verify:data` checks 179 + 13). The funnel adds 3 people who hold no money in the export but bought tokens in the **synthetic** secondary trades. Those trades also explain Holding now 155 vs 149. Known gap: restricting trade buyers to investors with money in the export would remove it.

## Round 4 additions
- **Downloads:** one icon button (`ExportMenu`) with CSV, Excel (.xlsx) and PDF, on Activity, Alerts, the investor table and Finance's tranche position. Writers are in-house in `src/lib/export.ts` (no dependency). Exports cover every row in the current tab/period/filters, not only the visible page. They carry account ID and name, never contact fields.
- **Paging:** Activity and Account alerts show 6 rows per page (`usePaged` + `Pager` in `Primitives.tsx`); the page resets when the tab or period changes.
- **Risk rating:** no Awaiting review list. Clicking a level or the ring opens a popover (up to 6 IDs, then "Show all in table"), reusing the `risk:<level>` / `risk:review` list keys.
- **Subscription progress:** Groups menu (show/hide Current, Upcoming, Active; kept in `localStorage`, per viewer), search, product filter, sort (select or header click), product tags (`ProductTag`, fee palette).
- **Investor Ops layout (decided 15 Dec, option D):** row 1 = Onboarding funnel (wide) · Risk rating; row 2 = Recent activity · Upcoming payments; row 3 = Account alerts, full width. The `?layout=` review options are removed.

## Round 5 additions (31 Dec)
- **Admin accounts** (Technology, next to Incidents): back-office admin accounts in `src/data/adminAccounts.ts` (synthetic; staff by name and role, never email or phone), selector `adminAccess` / `adminFlags` in `ops.ts`. Each account must trace to an approved **Access request** item in the governance tracker (`governance.ts`, GOV-123 to GOV-127; GOV-123 is the annual re-certification that covers older accounts). Flags: no tracker approval, self-approved (red); dormant 90d+, never used (amber). Flagged rows sort first; the GOV ref opens the item on Governance. The count of accounts created follows the period selector. There is no live feed from the admin console or the tracker yet.
- **Tranche labels:** tables that show the issuer in its own column show the tranche name without the issuer prefix (`trancheShortName`: "Arus Marine Note 1" → "Note 1"); the full name is on hover and still matches search.
- **Onboarding funnel hover** shows percentages: each loss as a share of those who reached the step before, and of everyone registered.

## Round 6 additions (31 Dec)
- **Page renamed:** "Investor Operations" is now **Operations** (route key stays `investors`). Staff titles such as "Head of Investor Operations" are unchanged.
- **Database-layout downloads** (Operations → All investors → download menu only, not Executive Overview): *Individual Investors* (the export's 37 columns, same order and spelling, 1,861 rows) and *User Account Balances* (12 columns; 205 accounts with money or a wallet balance; the export had 227 because it also lists empty accounts). `src/lib/selectors/databaseExport.ts`. Token Amount = total ever subscribed (the import keeps that, not the raw column); Token Balance is written as 0 (not imported); dates are month-first like the export.
- **Columns menu** on the investor table adds any database column; contact columns are synthetic and off by default; the choice is kept in `localStorage`.
- **Period picker:** the two date fields are greyed out unless **Custom dates** is chosen in the period menu; choosing it keeps the current range. The "which panels follow the period" line is now behind an (i) beside the dates.
- **InfoTip** opens on click (it used to toggle shut when hover had already opened it).

## Open items / likely next steps
- **Confirm the money mapping** of the database export with Finance (what Token Amount, Inital Token Amount and Token Value mean). Every RM figure depends on it; see the export section above.
- **Replace the revenue budget** with Finance's real 2026 budget; the current one is scaled to fit the synthetic book.
- **AML backlog in the export:** some accounts show AML pending for 1,000+ days. Ask compliance whether they are real backlog or stale statuses.
- **Persist recorded payments and share them** with named editors, plus an audit log. This needs a store or backend, and access control.
- **Decide whether recording a release** should move a tranche from Closed to Issued.
- **Confirm the profit timing** (half-yearly vs at maturity) and the invoicing rules above.
- **Tranche table at 1280px:** it scrolls sideways inside its card. The page itself doesn't.
- **P&L upload:** a mock only; it reads no file.
- **Finance's own Excel column headers** haven't been shared yet. Rename columns to match them when they arrive.

## Publishing
The shared claude.ai dashboard link is updated by Claude, from `dist-single/kldx-management.html`. Other agents can't publish there. Show changes with `npm run dev`, or by sharing the built single HTML file.

## Working style
- Work on a **new branch** and open a **pull request against `main`**. Keep pull requests small.
- **Don't edit the same branch another agent is using.** The `claude/*` branches belong to Claude sessions.
- Commit messages say what changed and why. Never commit secrets.
