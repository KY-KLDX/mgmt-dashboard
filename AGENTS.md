# AGENTS.md: handover for coding agents (Codex, Claude, others)

Read this before changing anything. It records decisions made with the product owner that are **not obvious from the code**. Read `README.md` too: it describes the pages and the data model in more detail.

## What this is
A clickable **prototype** of the KLDX management dashboard (CEO / senior management, Finance, Operations).
- It runs on **fixed synthetic data**, reported as at **8 Dec 2026, 08:30 MYT**. The financial year runs January to December. October and November 2026 are closed months; December is the month in progress.
- It has no backend, login or API.
- **Stack:** React 18 · TypeScript (strict, `noUnusedLocals`) · Vite 5 · Tailwind 3 with CSS-variable colour tokens (`src/index.css`, light and dark) · Recharts 2 · lucide-react.
- **State:** a React context and reducer in `src/state/AppState.tsx`. Page filters live in the URL hash.

## Commands (Node 20+)
| Command | What it does |
| --- | --- |
| `npm ci` | Install |
| `npm run dev` | Dev server on http://localhost:5173 |
| `npm run typecheck` | Strict TypeScript check (also covers `scripts/`) |
| `npm run verify:data` | 118 data-reconciliation checks. **Must pass.** |
| `npm run smoke` | 78 browser checks. Needs `npm run dev` running, and `CHROME_PATH` set to a local Chrome or Chromium binary (e.g. macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`). |
| `npm run build:single` | Builds one self-contained file, `dist-single/kldx-management.html`, to open or share. |

**Before every commit:** run `typecheck`, `verify:data` and `smoke`. Then check the changed page in light and dark mode at 1440px wide and at phone width (390px). The page must never scroll sideways; wide tables scroll inside their own card.

## Hard rules
1. **Privacy.** The data holds **no investor names**, only ID and initials (`INV-1017 · SFO`). The full investor table shows **IDs only**. Never add names, emails or phone numbers, not even synthetic ones.
2. **Every figure comes from a pure selector** in `src/lib/selectors/*`, so totals reconcile across pages. When you add or change a figure, add a check to `scripts/verify-data.ts`.
3. **Synthetic data stays labelled.** Keep the "Synthetic data" badge, and never present a figure as real KLDX performance.
4. **Charts:** no dual-axis charts.
   - Use the colour tokens (`--series-*`, `--fee-*`, `--accent`, `--crit`, `--warn`, `--good`) rather than raw hex.
   - Any new categorical palette must pass a colour-blind validator in both light and dark. The fee palette is indigo, teal, soft violet, sand, blue, and it passed.
   - Status colours (red, amber, green) mean status only; never use them as series colours.
5. **UI consistency across Executive Overview, Investor Operations and Finance:**
   - Reuse `Panel` (serif title with a plain icon), `HeroKpi` (KPI cards; tinted icon tiles **only** here), `StatusBadge`, and the table header style (sunken row, 11.5px semibold).
   - Comparison labels read "vs Nov 2026" (the month before the reporting month).
6. **Executive Overview is a summary.** Its subscription progress doesn't open drawers: hovering shows detail, and clicking goes to Investor Operations. No operational tables belong on it.
7. **Investor Operations** holds the operational detail: one subscription progress table that also tracks the steps after close (cap allocation → mint → allocate → notify → profit payments → redeemed). **Finance** is the money view.
8. **Period selector vs snapshot.** Investor information (table, funnel, verification, risk) is always the latest snapshot. Give every `Panel` a `scope`: `"period"` if the selector changes it, `"snapshot"` if not.
9. **Verification is KYC then AML** (no CTOS). The headline card is **"Fully verified investors"** (KYC and AML done, account approved). Investors who have not finished KYC are **"Not screened"** and are left out of the Risk rating card. Risk *rating* is watchlist-based; its Pending state is labelled **"Pending review"** (compliance has not yet set the rating).
10. **Profile changes** record the field that changed, never the old or new value.

## Finance page: agreed model and wording
- **Tranche position** has one row per tranche, with these columns:
  - **Funding:** in plain words. "Not open yet · opens 3 Nov", "RM 1.84m subscribed of RM 4.0m (46%)" or "RM 3.80m raised of RM 4.0m (95%)". Never "requested".
  - **KLDX fees:** our revenue. Fees earned, plus anything an issuer still owes KLDX ("Owed RM 80,000 · application + DD · 20 days overdue").
  - **Issuer payment due:** profit or principal the issuer owes **investors**. KLDX receives it and passes it on, so it isn't our revenue.
  - **Due to pay out:** release of funds to the issuer, or investor payouts.
  - **Next action:** one plain sentence. Priority is overdue first, then shortfall, then due within 10 days. Within the same urgency, the larger amount comes first.
- **Colours:** red = overdue · amber = due within 10 days · grey = later · green = settled only (green never means "not urgent").
- **Expanded row:** shows the **payment schedule** only, sorted by due date. Items carry direction labels: `Issuer → KLDX`, `KLDX → investors`, `KLDX → issuer`, `Fee · …`.
- **Recording a payment:** **one whole line at a time** (✎ or double-click, then ✓). A **bank / payment ref is required**. A line shows "Updated … by …", and Undo is available.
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
- **P&L revenue budget:** scaled to the all-fee level, about 2× the original budget (`src/data/pnl.ts`).

## Phase 2 additions (synthetic data model)
- **Secondary trading:** 25 planned trades in `src/data/tradeRows.ts` (Aug–Dec 2026). `investors.ts` builds `TRADES` from that plan so a seller never sells more than they hold (it may move a trade to another tranche the seller holds); `src/data/trades.ts` re-exports it. and `src/data/linkedAccounts.ts` (2 linked-account groups, IDs only).
- **Holdings** = allocated subscriptions + bought − sold (`src/lib/selectors/holdings.ts`). Trades net to zero per tranche, so tranche totals, fees and revenue don't move; current holders, value bands and AUM split do.
- **Surveillance alerts** are derived from the trades (price move > 8% vs the previous trade in that tranche; linked accounts trading with each other), never hand-written.
- **Upcoming payments** (Investor Operations) and Finance's "due in 30 days" KPI share one selector, `upcomingPayments` in `operations.ts`.
- **Revenue target:** the P&L revenue budget, with P&L rows (costs and budget) to Dec 2026 in `src/data/pnl.ts` (synthetic; Oct and Nov closed, Dec budget only). It is company-wide: Finance's Revenue by fee type shows the target line only for **All products** (there is no budget per product).
- **Onboarding funnel** (sequential; a step counts only if every earlier step was reached): Registered → Email verified → KYC → AML → Approved → Deposited → Invested (ever allocated or bought tokens; a top-up alone doesn't count) → Holding now. It opens on All investors. `emailVerifiedOn` is synthetic and derived without the PRNG.
- **Anomaly alerts** (group "Anomalies", rules in `activity.ts`, planted cases in `src/data/investors.ts` and TRD-025): money moved before verification, activity while under review (`UNDER_REVIEW_SINCE`), spend exceeds wallet (the only negative wallet, INV-1095), withdrawal after bank change, dormant account spike (120+ days, RM 100k+).
- **Layout:** Investor Ops row 1 = Upcoming payments (narrow) · Risk rating (compact, wider) · Onboarding funnel; row 2 = Recent activity · Account alerts. Value bands moved to Issuers → Investor AUM (with the Concentrated badge). Issuers' pace panel is "Subscription run-rate"; Who invests is a matrix of split squares, one per tranche.

## Real-scale dataset (8 Dec 2026)
The investor base matches KLDX's approximate real scale (figures from the product owner, 8 Dec 2026). Targets live in `TARGETS` in `src/data/investors.ts` and are checked by `verify:data`:
- **2,190 registered**, **490 fully verified**, about **1,700 not fully verified** (45 awaiting approval, 260 AML incomplete, 470 KYC incomplete, the rest registered only).
- **About 195 ever allocated tokens** (the real figure is "200 or fewer"), **about 145 holding now**.
- **119 fully redeemed** from a matured tranche; about **70 of them rolled over** into a later tranche (assumption: the split was not given).
- **Amounts were kept** (tranche sizes, revenue, P&L), so the average ticket is larger per investor rather than more tranches.
- The 58 hand-made investors (INV-1001 to INV-1173) carry the planted alerts; the rest are generated with a separate PRNG.
- **Tranches:** TR-2610 to TR-2615 closed and issued in Oct–Nov 2026; TR-2602 matured on 18 Nov. TR-2616 to TR-2621 are live as at 8 Dec (closed awaiting issuance, fully subscribed, open, upcoming).
- **Operational records** (obligations, governance, tech, issuer updates, profile changes, planted alerts) were moved forward 46 days with the reporting date, so their status relative to "today" is unchanged.
- The investor table shows 25 rows per page.

## Round 4 additions
- **Downloads:** one icon button (`ExportMenu`) with CSV, Excel (.xlsx) and PDF, on Activity, Alerts, the investor table and Finance's tranche position. Writers are in-house in `src/lib/export.ts` (no dependency). Exports cover every row in the current tab/period/filters, not only the visible page. IDs and initials only.
- **Paging:** Activity and Account alerts show 6 rows per page (`usePaged` + `Pager` in `Primitives.tsx`); the page resets when the tab or period changes.
- **Risk rating:** no Awaiting review list. Clicking a level or the ring opens a popover (up to 6 IDs, then "Show all in table"), reusing the `risk:<level>` / `risk:review` list keys.
- **Subscription progress:** Groups menu (show/hide Current, Upcoming, Active; kept in `localStorage`, per viewer), search, product filter, sort (select or header click), product tags (`ProductTag`, fee palette).
- **Layout options pending a decision:** `?layout=a|b|c|d` on `#/investors` (see `rows` in `Investors.tsx`). Keep one and delete the rest once the product owner picks.

## Open items / likely next steps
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
