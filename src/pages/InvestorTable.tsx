import { investorMatches } from '../lib/identity';
import { Users } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '../components/ui/Badge';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Chips, SearchInput, Select, Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { daysFromAsOf } from '../data/asOf';
import { riskProfileFor, type RiskLevel3 } from '../data/riskProfiles';
import { TRANCHES } from '../data/tranches';
import { ExportMenu } from '../components/ui/ExportMenu';
import type { ExportTable } from '../lib/export';
import { date, int, relative, rm } from '../lib/format';
import { manualCheck, urgencyKey } from '../lib/selectors/checks';
import { resolveInvestorList } from '../lib/selectors/investorLists';
import { allInvestorMetrics, bandIndex, bands, isAmlIncomplete, isKycIncomplete, type InvestorMetrics } from '../lib/selectors/investors';
import { useApp } from '../state/AppState';

type Tab = 'urgency' | 'current' | 'deposits' | 'wallet';
const SORT: Record<Tab, { key: string; dir: 'asc' | 'desc' }> = {
  urgency: { key: 'urg', dir: 'asc' }, current: { key: 'cur', dir: 'desc' }, deposits: { key: 'dep', dir: 'desc' }, wallet: { key: 'wal', dir: 'desc' },
};
const RISK_RANK: Record<RiskLevel3, number> = { High: 0, Pending: 1, Medium: 2, Low: 3, 'Not screened': 4 };
const riskTone = (l: RiskLevel3) => (l === 'High' ? 'crit' : l === 'Pending' ? 'warn' : l === 'Medium' ? 'accent' : 'mute');
const verification = (m: InvestorMetrics) => (isKycIncomplete(m.inv) || !m.inv.kycCompletedOn ? 'kyc' : isAmlIncomplete(m.inv) || !m.inv.amlCompletedOn ? 'aml' : 'done');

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
    { key: 'name', header: 'Investor', render: (m) => (
      <span className="whitespace-nowrap font-medium">{m.inv.name}<span className="block text-[11.5px] font-normal text-ink-3">{m.inv.id} · {m.inv.investorType ?? 'Type not declared'}</span></span>
    ), sort: (m) => m.inv.name },
    { key: 'cur', header: 'Current subscriptions', align: 'right', render: (m) => rm(m.current), sort: (m) => m.current },
    { key: 'dep', header: 'Lifetime deposits', align: 'right', render: (m) => rm(m.deposits), sort: (m) => m.deposits, secondary: true },
    { key: 'wal', header: 'Wallet balance', align: 'right', render: (m) => <span className="text-ink-2">{rm(m.wallet)}</span>, sort: (m) => m.wallet },
    { key: 'n', header: 'No. current', align: 'right', render: (m) => m.currentCount, sort: (m) => m.currentCount, secondary: true },
    { key: 'last', header: 'Last activity', render: (m) => <span className="num whitespace-nowrap" title={date(m.inv.lastActivity)}>{relative(daysFromAsOf(m.inv.lastActivity))}</span>, sort: (m) => m.inv.lastActivity },
    { key: 'ver', header: 'KYC → AML', render: (m) => {
      const v = verification(m);
      return v === 'done' ? <StatusBadge status="Verified" tone="good" />
        : <StatusBadge status={v === 'kyc' ? (m.inv.onboardingStartedOn ? 'KYC pending' : 'Not started') : 'AML pending'} tone={m.inv.onboardingStartedOn ? 'warn' : 'mute'} />;
    }, sort: (m) => verification(m) },
    { key: 'risk', header: 'Risk rating', render: (m) => {
      const r = riskProfileFor(m.inv.id);
      return <span title={r.level === 'Not screened' ? 'AML screening starts once KYC is complete' : r.level === 'Pending' ? 'Rated once AML screening finishes' : r.factors.join(' · ') || 'No watchlist or risk factors'}><StatusBadge status={r.review === 'Pending review' ? 'High · review' : r.level} tone={riskTone(r.level)} /></span>;
    }, sort: (m) => RISK_RANK[riskProfileFor(m.inv.id).level] },
    { key: 'urg', header: 'Notes', render: (m) => {
      const c = manualCheck(m, thresholds);
      return c.note ? <span className={`block min-w-[220px] max-w-[340px] text-[12.5px] ${c.rank <= 2 ? 'text-ink' : 'text-ink-2'}`}>{c.note}</span> : <span className="text-ink-3">—</span>;
    }, sort: (m) => urgencyKey(m, thresholds) },
  ];

  const exportInvestors = (): ExportTable => ({ name: 'kldx-investors', title: 'All investors', header:
    ['Investor ID', 'Name', 'Investor type', 'Current subscriptions (RM)', 'Lifetime deposits (RM)', 'Wallet (RM)', 'Last activity', 'Verification', 'Risk rating', 'Notes'],
    rows: rows.map((m) => [m.inv.id, m.inv.name, m.inv.investorType ?? 'Not declared', m.current, m.deposits, m.wallet, m.inv.lastActivity,
      verification(m) === 'done' ? 'Verified' : `${verification(m).toUpperCase()} pending`, riskProfileFor(m.inv.id).level === 'Pending' ? 'Pending review' : riskProfileFor(m.inv.id).level, manualCheck(m, thresholds).note]),
  });

  return (
    <div id="investor-table" className="scroll-mt-40">
      <Panel icon={Users} iconTile="blue" title="All investors" scope="snapshot"
        info="Every investor record, by account ID and name. Sorted by what needs a manual check first. Clicking a band, funnel stage, alert or headline card above filters this list."
        actions={<>
          <Tabs label="Sort investors" value={tab} onChange={setTab} tabs={[{ key: 'urgency', label: 'Needs checking' }, { key: 'current', label: 'By subscriptions' }, { key: 'deposits', label: 'By deposits' }, { key: 'wallet', label: 'By wallet' }]} />
          <ExportMenu label="Download investors" note="All investors matching the filters" table={exportInvestors} />
        </>}>
        <div className="flex flex-wrap items-end gap-3 border-y border-line px-6 py-3">
          <SearchInput id="inv-q" value={q} onChange={setQ} placeholder="ID or name, e.g. 79702 or Irfan" />
          <Select id="inv-tr" label="Tranche" value={tranche} onChange={setTranche} options={[{ value: '', label: 'Any tranche' }, ...[...TRANCHES].reverse().map((t) => ({ value: t.id, label: `${t.id} · ${t.name}` }))]} />
          <Select id="inv-ss" label="Subscription" value={subStatus} onChange={setSubStatus} options={[{ value: '', label: 'Any' }, ...['Allocated', 'Pending', 'Rejected', 'Cancelled'].map((s) => ({ value: s, label: s }))]} />
          <Select id="inv-band" label="Value band" value={band} onChange={setBand} options={[{ value: '', label: 'All bands' }, ...bandRows.map((b) => ({ value: String(b.key), label: b.short }))]} />
          <Select id="inv-ver" label="KYC → AML" value={ver} onChange={setVer} options={[{ value: '', label: 'Any' }, { value: 'kyc', label: 'KYC pending' }, { value: 'aml', label: 'AML pending' }, { value: 'done', label: 'Fully verified' }]} />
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
