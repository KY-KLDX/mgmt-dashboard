import { investorMatches } from '../lib/identity';
import { Columns3, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import { StatusBadge } from '../components/ui/Badge';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Chips, SearchInput, Select, Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { daysFromAsOf } from '../data/asOf';
import { riskProfileFor, type RiskLevel3 } from '../data/riskProfiles';
import { TRANCHES } from '../data/tranches';
import { ExportMenu, useDismiss } from '../components/ui/ExportMenu';
import { CSV_PEOPLE } from '../data/csvPeople';
import { individualInvestorRecord, individualInvestorsSheet, INDIVIDUAL_INVESTOR_COLUMNS, userBalancesSheet } from '../lib/selectors/databaseExport';
import type { ExportTable } from '../lib/export';
import { date, int, relative, rm } from '../lib/format';
import { otherChecks, urgencyKey, waitingStep } from '../lib/selectors/checks';
import { resolveInvestorList } from '../lib/selectors/investorLists';
import { allInvestorMetrics, bandIndex, bands, isAmlIncomplete, isKycIncomplete, type InvestorMetrics } from '../lib/selectors/investors';
import { useApp } from '../state/AppState';

type Tab = 'urgency' | 'current' | 'deposits' | 'wallet';
const SORT: Record<Tab, { key: string; dir: 'asc' | 'desc' }> = {
  urgency: { key: 'urg', dir: 'asc' }, current: { key: 'cur', dir: 'desc' }, deposits: { key: 'dep', dir: 'desc' }, wallet: { key: 'wal', dir: 'desc' },
};
const RISK_RANK: Record<RiskLevel3, number> = { High: 0, Pending: 1, Medium: 2, Low: 3, 'Not screened': 4 };
const riskTone = (l: RiskLevel3) => (l === 'High' ? 'crit' : l === 'Pending' ? 'warn' : l === 'Medium' ? 'accent' : 'mute');
type KycState = 'Approved' | 'Pending' | 'Rejected' | 'Not started';
type AmlState = 'Approved' | 'Pending' | 'Rejected' | '—';
const kycState = (i: InvestorMetrics['inv']): KycState => i.kycCompletedOn && !isKycIncomplete(i) ? 'Approved' : i.kycStatus === 'REJECTED' ? 'Rejected' : i.onboardingStartedOn ? 'Pending' : 'Not started';
const amlState = (i: InvestorMetrics['inv']): AmlState => kycState(i) !== 'Approved' ? '—' : i.amlCompletedOn && !isAmlIncomplete(i) ? 'Approved' : i.amlStatus === 'REJECTED' ? 'Rejected' : 'Pending';
const KYC_RANK: Record<KycState, number> = { Rejected: 0, Pending: 1, 'Not started': 2, Approved: 3 };
const AML_RANK: Record<AmlState, number> = { Rejected: 0, Pending: 1, '—': 2, Approved: 3 };
const verification = (m: InvestorMetrics) => (isKycIncomplete(m.inv) || !m.inv.kycCompletedOn ? 'kyc' : isAmlIncomplete(m.inv) || !m.inv.amlCompletedOn ? 'aml' : 'done');

type DbColumn = (typeof INDIVIDUAL_INVESTOR_COLUMNS)[number];
/** Database columns that hold generated fake contact or identity values. */
const CONTACT_COLS: DbColumn[] = ['Personal Title', 'Email', 'Phone Country', 'Phone', 'Date Of Birth', 'Age', 'Identification No.', 'Residential Address', 'Postcode', 'City', 'Address', 'Declaration Tax Resident'];
/** Every database column the table can add (ID and Full Name are always in the Investor column). */
const EXTRA_COLS = INDIVIDUAL_INVESTOR_COLUMNS.filter((c) => c !== 'ID' && c !== 'Full Name');
const MONEY_COLS: DbColumn[] = ['Token Amount', 'Token Balance', 'Inital Token Amount'];
const COLS_KEY = 'kldx.investorColumns';
function loadCols(): DbColumn[] {
  try { const v = JSON.parse(window.localStorage.getItem(COLS_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((c): c is DbColumn => (EXTRA_COLS as string[]).includes(c)) : []; } catch { return []; }
}
function saveCols(v: DbColumn[]) { try { window.localStorage.setItem(COLS_KEY, JSON.stringify(v)); } catch { /* storage blocked: keep in memory only */ } }
let records: Map<string, ReturnType<typeof individualInvestorRecord>> | null = null;
const recordFor = (id: string) => {
  records ??= new Map(CSV_PEOPLE.map((p) => [p.id, individualInvestorRecord(p)]));
  return records.get(id);
};

/** Show or hide the database columns. Contact fields are generated fakes and start hidden. */
function ColumnsMenu({ shown, onChange }: { shown: DbColumn[]; onChange: (v: DbColumn[]) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const toggle = (c: DbColumn) => onChange(shown.includes(c) ? shown.filter((x) => x !== c) : EXTRA_COLS.filter((x) => x === c || shown.includes(x)));
  const group = (title: string, cols: DbColumn[]) => (
    <fieldset className="px-3 py-1.5">
      <legend className="flex w-full items-center justify-between pb-1 text-[12px] font-semibold text-ink-2">{title}
        <span className="flex gap-2 text-[11.5px] font-medium">
          <button type="button" className="text-accent hover:underline" onClick={() => onChange(EXTRA_COLS.filter((x) => shown.includes(x) || cols.includes(x)))}>All</button>
          <button type="button" className="text-accent hover:underline" onClick={() => onChange(shown.filter((x) => !cols.includes(x)))}>None</button>
        </span>
      </legend>
      {cols.map((c) => (
        <label key={c} className="flex items-center gap-2 py-0.5 text-[12.5px]"><input type="checkbox" checked={shown.includes(c)} onChange={() => toggle(c)} />{c}</label>
      ))}
    </fieldset>
  );
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} title="Columns" aria-label="Columns"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] text-ink-2 hover:bg-sunken hover:text-ink">
        <Columns3 size={15} aria-hidden />Columns{shown.length > 0 && <span className="num rounded bg-accent-soft px-1 text-[11px] font-semibold text-accent">+{shown.length}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Choose columns" className="fixed inset-x-4 top-24 z-40 max-h-[70vh] overflow-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-9 sm:max-h-[460px] sm:w-72 rounded-xl border border-line bg-surface py-1 shadow-lift animate-fadein">
          <p className="px-3 pb-1 pt-1.5 text-[11.5px] text-ink-3">Add any column from the database export. The view above stays as it is.</p>
          {group('Contact and identity (synthetic)', CONTACT_COLS)}
          <div className="border-t border-line" />
          {group('Profile, status and money', EXTRA_COLS.filter((c) => !CONTACT_COLS.includes(c)))}
          <p className="border-t border-line px-3 pb-1.5 pt-1.5 text-[11px] text-ink-3">Contact values are generated fakes (example.invalid emails, SYN- IC numbers), never the real export.</p>
        </div>
      )}
    </div>
  );
}

/**
 * The full investor list (account ID and name). Chart, funnel and alert clicks above set `listKey`, which
 * narrows the table to those investors and shows a removable filter chip. Latest snapshot:
 * the period selector does not change it.
 */
export function InvestorTable({ listKey, onClearList }: { listKey: string; onClearList: () => void }) {
  const { thresholds, bands: bandCfg, period, openDrawer } = useApp();
  const [tab, setTab] = useState<Tab>('urgency');
  const [q, setQ] = useState('');
  const [band, setBand] = useState('');
  const [ver, setVer] = useState('');
  const [risk, setRisk] = useState('');
  const [tranche, setTranche] = useState('');
  const [subStatus, setSubStatus] = useState('');
  const [dbCols, setDbCols] = useState<DbColumn[]>(loadCols);
  const changeCols = (v: DbColumn[]) => { setDbCols(v); saveCols(v); };
  const bandRows = bands(bandCfg);
  const list = listKey ? resolveInvestorList(listKey, { thresholds, bands: bandCfg, period }) : null;

  let rows: InvestorMetrics[] = allInvestorMetrics();
  if (list) rows = rows.filter((m) => list.ids.includes(m.inv.id));
  else if (tab === 'current') rows = rows.filter((m) => m.currentCount > 0);
  else if (tab === 'deposits') rows = rows.filter((m) => m.deposits > 0);
  else if (tab === 'wallet') rows = rows.filter((m) => m.wallet > 0);
  if (band) rows = rows.filter((m) => m.currentCount > 0 && bandIndex(m.current, bandCfg) === Number(band));
  if (ver) rows = rows.filter((m) => verification(m) === ver);
  if (risk) rows = rows.filter((m) => riskProfileFor(m.inv.id).level === risk);
  if (tranche || subStatus) rows = rows.filter((m) => m.subs.some((s) => (!tranche || s.trancheId === tranche) && (!subStatus || s.status === subStatus)));
  if (q) rows = rows.filter((m) => investorMatches(m.inv, q));

  const trancheName = (id: string) => TRANCHES.find((t) => t.id === id)?.name ?? id;
  const chips = [
    list && { key: 'list', label: list.title, onRemove: onClearList },
    tranche && { key: 'tr', label: trancheName(tranche), onRemove: () => setTranche('') },
    subStatus && { key: 'ss', label: `Subscription ${subStatus.toLowerCase()}`, onRemove: () => setSubStatus('') },
    band && { key: 'band', label: `Band ${bandRows[Number(band)]?.short}`, onRemove: () => setBand('') },
    ver && { key: 'ver', label: ver === 'done' ? 'Fully verified' : `${ver.toUpperCase()} pending`, onRemove: () => setVer('') },
    risk && { key: 'risk', label: `Risk ${risk.toLowerCase()}`, onRemove: () => setRisk('') },
    q && { key: 'q', label: `“${q}”`, onRemove: () => setQ('') },
  ].filter(Boolean) as { key: string; label: string; onRemove: () => void }[];
  const clearAll = () => { onClearList(); setBand(''); setVer(''); setRisk(''); setQ(''); setTranche(''); setSubStatus(''); };

  const columns: Column<InvestorMetrics>[] = [
    { key: 'name', header: 'Investor', tip: 'Full name, account ID and declared investor type (Retail, Sophisticated or Not declared).', render: (m) => (
      <span className="whitespace-nowrap font-medium">{m.inv.name}<span className="block text-[11.5px] font-normal text-ink-3">{m.inv.id} · {m.inv.investorType ?? 'Type not declared'}</span></span>
    ), sort: (m) => m.inv.name },
    { key: 'cur', header: 'Current subscriptions', tip: 'Face value of tokens held now in tranches that have not matured, including bought and minus sold on the secondary market.', align: 'right', render: (m) => rm(m.current), sort: (m) => m.current },
    { key: 'dep', header: 'Lifetime deposits', tip: 'Every successful wallet top-up since the account opened.', align: 'right', render: (m) => rm(m.deposits), sort: (m) => m.deposits, secondary: true },
    { key: 'wal', header: 'Wallet balance', tip: 'Cash in the KLDX wallet now, not yet invested or withdrawn.', align: 'right', render: (m) => <span className="text-ink-2">{rm(m.wallet)}</span>, sort: (m) => m.wallet },
    { key: 'n', header: 'No. current', tip: 'Number of unmatured tranches the investor holds now.', align: 'right', render: (m) => m.currentCount, sort: (m) => m.currentCount, secondary: true },
    { key: 'last', header: 'Last activity', tip: 'Most recent login, deposit, subscription, trade or withdrawal.', render: (m) => <span className="num whitespace-nowrap" title={date(m.inv.lastActivity)}>{relative(daysFromAsOf(m.inv.lastActivity))}</span>, sort: (m) => m.inv.lastActivity },
    { key: 'kyc', header: 'KYC', tip: 'Identity check (eKYC). Not started = registered but never began KYC. Pending = started, not yet approved.', render: (m) => {
      const k = kycState(m.inv);
      return <StatusBadge status={k} tone={k === 'Approved' ? 'good' : k === 'Rejected' ? 'crit' : k === 'Pending' ? 'warn' : 'mute'} />;
    }, sort: (m) => KYC_RANK[kycState(m.inv)] },
    { key: 'aml', header: 'AML', tip: 'Anti-money-laundering screening against watchlists. It starts once KYC is approved; “—” means KYC is not approved yet.', render: (m) => {
      const a = amlState(m.inv);
      return a === '—' ? <span className="text-ink-3">—</span> : <StatusBadge status={a} tone={a === 'Approved' ? 'good' : a === 'Rejected' ? 'crit' : 'warn'} />;
    }, sort: (m) => AML_RANK[amlState(m.inv)] },
    { key: 'risk', header: 'Risk rating', tip: 'Compliance risk rating from AML screening (Final Risk Rating: watchlist and risk factors). It is not the investor’s risk profile or appetite. Pending review = screened, rating not set yet. Not screened = KYC not approved yet.', render: (m) => {
      const r = riskProfileFor(m.inv.id);
      return <span title={r.level === 'Not screened' ? 'AML screening starts once KYC is complete' : r.level === 'Pending' ? 'Rated once AML screening finishes' : r.factors.join(' · ') || 'No watchlist or risk factors'}><StatusBadge status={r.review === 'Pending review' ? 'High · review' : r.level === 'Pending' ? 'Pending review' : r.level} tone={riskTone(r.level)} /></span>;
    }, sort: (m) => RISK_RANK[riskProfileFor(m.inv.id).level] },
    { key: 'wait', header: 'Waiting', tip: 'The onboarding step this investor is stuck at, and for how long. KYC: days since they started KYC. AML: days since KYC was approved. Blank once both are done.', render: (m) => {
      const w = waitingStep(m.inv);
      return w ? <span className="num whitespace-nowrap"><span className="font-semibold">{w.step}</span> · {int(w.days)} days<span className="block text-[11.5px] text-ink-3">{w.since}</span></span> : <span className="text-ink-3">—</span>;
    }, sort: (m) => waitingStep(m.inv)?.days ?? -1 },
    { key: 'urg', header: 'Other checks', tip: 'Anything else operations should look at: account approval, a changed profile field awaiting review, high-risk enhanced review, failed deposits, source-of-funds checks.', render: (m) => {
      const n = otherChecks(m, thresholds);
      return n ? <span className="block min-w-[180px] max-w-[300px] text-[12.5px]">{n}</span> : <span className="text-ink-3">—</span>;
    }, sort: (m) => urgencyKey(m, thresholds) },
    ...dbCols.map((c): Column<InvestorMetrics> => ({
      key: `db:${c}`, header: c, align: MONEY_COLS.includes(c) || c === 'Age' ? 'right' : undefined,
      tip: CONTACT_COLS.includes(c) ? `${c} from the database layout. Synthetic: a generated fake value, not the real export.` : `${c}, as in the database export (synthetic data).`,
      render: (m) => {
        const v = recordFor(m.inv.id)?.[c] ?? '';
        if (v === '') return <span className="text-ink-3">—</span>;
        return MONEY_COLS.includes(c) ? rm(Number(v)) : <span className={`block whitespace-nowrap ${CONTACT_COLS.includes(c) ? 'text-ink-2' : ''}`} data-testid={`db-${c}`}>{v}</span>;
      },
      sort: (m) => recordFor(m.inv.id)?.[c] ?? '',
    })),
  ];

  const exportInvestors = (): ExportTable => ({ name: 'kldx-investors', title: 'All investors', header:
    ['Investor ID', 'Name', 'Investor type', 'Current subscriptions (RM)', 'Lifetime deposits (RM)', 'Wallet (RM)', 'Last activity', 'KYC', 'AML', 'Risk rating', 'Waiting on', 'Days waiting', 'Other checks'],
    rows: rows.map((m) => [m.inv.id, m.inv.name, m.inv.investorType ?? 'Not declared', m.current, m.deposits, m.wallet, m.inv.lastActivity,
      kycState(m.inv), amlState(m.inv), riskProfileFor(m.inv.id).level === 'Pending' ? 'Pending review' : riskProfileFor(m.inv.id).level,
      waitingStep(m.inv)?.step ?? '', waitingStep(m.inv)?.days ?? '', otherChecks(m, thresholds)]),
  });

  return (
    <div id="investor-table" className="scroll-mt-40">
      <Panel icon={Users} iconTile="blue" title="All investors" scope="snapshot"
        info="Every investor record, by account ID and name. Sorted by what needs a manual check first. Clicking a band, funnel stage, alert or headline card above filters this list."
        actions={<>
          <Tabs label="Sort investors" value={tab} onChange={setTab} tabs={[{ key: 'urgency', label: 'Needs checking' }, { key: 'current', label: 'By subscriptions' }, { key: 'deposits', label: 'By deposits' }, { key: 'wallet', label: 'By wallet' }]} />
          <ColumnsMenu shown={dbCols} onChange={changeCols} />
          <ExportMenu label="Download investors" note="Current view: all investors matching the filters" table={exportInvestors}
            extras={[
              { label: 'Individual Investors · database layout', table: () => individualInvestorsSheet() },
              { label: 'User Account Balances · database layout', table: userBalancesSheet },
            ]}
            extrasNote="Same columns as the database export, every account, synthetic values. Contact fields are generated fakes." />
        </>}>
        <div className="flex flex-wrap items-end gap-3 border-y border-line px-6 py-3">
          <SearchInput id="inv-q" value={q} onChange={setQ} placeholder="ID or name, e.g. 79702 or Irfan" />
          <Select id="inv-tr" label="Tranche" value={tranche} onChange={setTranche} options={[{ value: '', label: 'Any tranche' }, ...[...TRANCHES].reverse().map((t) => ({ value: t.id, label: `${t.id} · ${t.name}` }))]} />
          <Select id="inv-ss" label="Subscription" value={subStatus} onChange={setSubStatus} options={[{ value: '', label: 'Any' }, ...['Allocated', 'Pending', 'Rejected', 'Cancelled'].map((s) => ({ value: s, label: s }))]} />
          <Select id="inv-band" label="Value band" value={band} onChange={setBand} options={[{ value: '', label: 'All bands' }, ...bandRows.map((b) => ({ value: String(b.key), label: b.short }))]} />
          <Select id="inv-ver" label="Verification" value={ver} onChange={setVer} options={[{ value: '', label: 'Any' }, { value: 'kyc', label: 'KYC pending' }, { value: 'aml', label: 'AML pending' }, { value: 'done', label: 'Fully verified' }]} />
          <Select id="inv-risk" label="Risk rating" value={risk} onChange={setRisk} options={[{ value: '', label: 'Any' }, ...(['High', 'Medium', 'Low', 'Pending', 'Not screened'] as const).map((l) => ({ value: l, label: l === 'Pending' ? 'Pending review' : l }))]} />
          <span className="ml-auto text-[12px] text-ink-3">{int(rows.length)} investors</span>
        </div>
        {chips.length > 0 && <div className="border-b border-line px-6 py-2.5"><Chips chips={chips} onClear={clearAll} /></div>}
        <DataTable key={`${tab}-${listKey}`} caption="All investors" pageSize={25} rows={rows} rowKey={(m) => m.inv.id} onRowClick={(m) => openDrawer({ kind: 'investor', id: m.inv.id })}
          maxHeight="640px" initialSort={SORT[tab]} columns={columns} />
      </Panel>
    </div>
  );
}
