import { useState } from 'react';
import { SeverityBadge, StatusBadge, toneFor } from '../components/ui/Badge';
import { DataTable } from '../components/ui/DataTable';
import { KpiCard, deltaTarget } from '../components/ui/KpiCard';
import { Card, Chips, InfoTip, Select, Tabs } from '../components/ui/Primitives';
import { PeriodLabel } from '../components/ui/Showcase';
import type { AdminAccount } from '../data/adminAccounts';
import { daysBetween, AS_OF, daysFromAsOf } from '../data/asOf';
import { AVAILABILITY, CYBER_RISKS, INCIDENTS, RESILIENCE } from '../data/tech';
import type { CyberRisk, Incident } from '../data/types';
import { date, dateTime, int, monthLong } from '../lib/format';
import { ADMIN_DORMANT_DAYS, adminAccess, type AdminFlag, incidentOpen, ratingFromScore, riskOverdue, riskRating, riskScore, techKpis, topRisks } from '../lib/selectors/ops';
import { useApp, useParam } from '../state/AppState';

const SEV_ORDER = ['Critical', 'High', 'Medium', 'Low'];

export function TechnologyPage() {
  const { openDrawer, params, period, navigate } = useApp();
  const admin = adminAccess(period.start, period.end);
  const [sev, setSev] = useParam('severity');
  const [scope, setScope] = useParam('scope', 'open');
  const [cell, setCell] = useState<string | null>(null);
  const k = techKpis();
  const trend = k.riskTrend;
  const last = trend[trend.length - 1];
  const prev = trend[trend.length - 2];

  const incidents = INCIDENTS.filter((i) => (scope === 'open' ? incidentOpen(i) : true) && (!sev || i.severity === sev));
  const risks: CyberRisk[] = cell ? CYBER_RISKS.filter((r) => `${r.likelihood}-${r.impact}` === cell) : topRisks();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Critical incidents" value={int(k.critical.length)} tone={k.critical.length ? 'crit' : undefined} delta={deltaTarget(k.critical.length)}
          sub={`Open critical incidents: ${k.critical.map((i) => i.service).join(', ') || 'none'}. Open high-severity: ${k.high.length}.`} onClick={() => setSev('Critical')} />
        <KpiCard label="Services affected" value={int(k.affected.length)} tone={k.affected.length ? 'warn' : undefined}
          sub={k.affected.join(', ') || 'All services operating normally'} />
        <KpiCard label="Overdue actions" value={int(k.overdueActions.length)} tone={k.overdueActions.length ? 'crit' : undefined} delta={deltaTarget(k.overdueActions.length)}
          sub={`${k.overdueActions.filter((a) => a.source.startsWith('INC')).length} incident actions and ${k.overdueActions.filter((a) => a.source.startsWith('CR')).length} risk treatments past target date. ${last.open} elevated cyber risks (${last.open - prev.open >= 0 ? '+' : ''}${last.open - prev.open} vs ${monthLong(prev.month)}).`}
          onClick={() => document.getElementById('risks')?.scrollIntoView({ behavior: 'smooth' })} />
        <KpiCard label="Below availability target" value={`${k.belowTarget.length} of ${AVAILABILITY.length}`} tone={k.belowTarget.length ? 'warn' : undefined}
          sub={k.belowTarget.map((a) => `${a.service} ${a.availability}% (target ${a.target}%)`).join('; ')}
          onClick={() => document.getElementById('resilience')?.scrollIntoView({ behavior: 'smooth' })} />
      </div>

      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-12">
      <Card title="Incidents" className="2xl:col-span-8" bodyClass="p-0"
        actions={<>
          <Select id="inc-sev" label="Severity" hideLabel value={sev} onChange={setSev} options={[{ value: '', label: 'All severities' }, ...SEV_ORDER.map((s) => ({ value: s, label: s }))]} />
          <Tabs label="Incident scope" value={scope as 'open' | 'all'} onChange={setScope} tabs={[{ key: 'open', label: 'Open', count: INCIDENTS.filter(incidentOpen).length }, { key: 'all', label: 'All (90 days)', count: INCIDENTS.length }]} />
        </>}>
        {sev && <div className="border-b border-line px-5 py-2.5"><Chips chips={[{ key: 's', label: `Severity: ${sev}`, onRemove: () => setSev('') }]} onClear={() => setSev('')} /></div>}
        <DataTable<Incident> caption="Incidents" rows={incidents} rowKey={(i) => i.id} onRowClick={(i) => openDrawer({ kind: 'incident', id: i.id })}
          initialSort={{ key: 'sev', dir: 'asc' }}
          columns={[
            { key: 'title', header: 'Incident', render: (i) => <span className="block min-w-[240px] font-medium">{i.title}<span className="block text-[11.5px] font-normal text-ink-3">{i.id} · {i.category}</span></span>, sort: (i) => i.title },
            { key: 'sev', header: 'Severity', render: (i) => <SeverityBadge severity={i.severity} />, sort: (i) => SEV_ORDER.indexOf(i.severity) * 10 + (incidentOpen(i) ? 0 : 5) },
            { key: 'svc', header: 'Business service', render: (i) => <span className="whitespace-nowrap">{i.service}</span>, sort: (i) => i.service },
            { key: 'impact', header: 'Business impact', render: (i) => <span className="block min-w-[260px] text-ink-2">{i.businessImpact}</span> },
            { key: 'det', header: 'Detected', render: (i) => <span className="num whitespace-nowrap">{dateTime(i.detectedAt)}</span>, sort: (i) => i.detectedAt, secondary: true },
            { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} />, sort: (i) => i.status },
            { key: 'owner', header: 'Owner', render: (i) => <span className="whitespace-nowrap">{i.owner}</span>, secondary: true },
            { key: 'target', header: 'Target resolution', render: (i) => (
              <span className={`num whitespace-nowrap ${incidentOpen(i) && i.targetResolution < AS_OF ? 'font-semibold text-crit' : ''}`}>{date(i.targetResolution)}</span>
            ), sort: (i) => i.targetResolution },
            { key: 'age', header: 'Age', align: 'right', render: (i) => `${daysBetween(i.detectedAt.slice(0, 10), AS_OF)}d`, sort: (i) => daysBetween(i.detectedAt.slice(0, 10), AS_OF) },
            { key: 'reg', header: 'Regulatory assessment', render: (i) => <span className="whitespace-nowrap text-ink-2">{i.regulatoryAssessment}</span>, secondary: true },
            { key: 'dec', header: 'Decision required', render: (i) => (i.decisionRequired ? <span className="block min-w-[220px] font-medium text-warn">{i.decisionRequired}</span> : <span className="text-ink-3">—</span>) },
          ]} />
      </Card>
      <AdminAccountsCard admin={admin} onGov={(id) => navigate({ page: 'governance', drawer: { kind: 'governance', id } })} />
      </div>

      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-12">
        <Card id="risks" className="scroll-mt-36 2xl:col-span-8" bodyClass="p-0"
          title={cell ? `Cyber risks at likelihood ${cell.split('-')[0]} × impact ${cell.split('-')[1]}` : 'Top five cyber risks'}
          actions={cell ? <Chips chips={[{ key: 'c', label: `Matrix cell ${cell.replace('-', ' × ')}`, onRemove: () => setCell(null) }]} onClear={() => setCell(null)} /> : undefined}>
          <DataTable<CyberRisk> caption="Top cyber risks" rows={risks} rowKey={(r) => r.id} onRowClick={(r) => openDrawer({ kind: 'risk', id: r.id })}
            initialSort={{ key: 'score', dir: 'desc' }}
            columns={[
              { key: 'title', header: 'Risk', render: (r) => <span className="block min-w-[220px] font-medium">{r.title}<span className="block text-[12px] font-normal text-ink-3">{r.description}</span></span>, sort: (r) => r.title },
              { key: 'area', header: 'Business area', render: (r) => <span className="whitespace-nowrap">{r.area}</span>, secondary: true },
              { key: 'score', header: 'L × I', align: 'right', render: (r) => `${r.likelihood} × ${r.impact}`, sort: (r) => riskScore(r) },
              { key: 'rating', header: 'Rating', render: (r) => <SeverityBadge severity={riskRating(r)} />, sort: (r) => riskScore(r) },
              { key: 'controls', header: 'Existing controls', render: (r) => <span className="block min-w-[180px] text-ink-2">{r.controls}</span>, secondary: true },
              { key: 'treat', header: 'Current treatment', render: (r) => <span className="block min-w-[180px] text-ink-2">{r.treatment}</span> },
              { key: 'owner', header: 'Owner', render: (r) => <span className="whitespace-nowrap">{r.owner}</span> },
              { key: 'target', header: 'Target date', render: (r) => (
                <span className="whitespace-nowrap"><span className={`num ${riskOverdue(r) ? 'font-semibold text-crit' : ''}`}>{date(r.targetDate)}</span>
                  {riskOverdue(r) && <span className="block"><StatusBadge status={`Overdue ${-daysFromAsOf(r.targetDate)}d`} tone="crit" /></span>}
                  {r.treatmentComplete && <span className="block"><StatusBadge status="Complete" /></span>}</span>
              ), sort: (r) => r.targetDate },
              { key: 'res', header: 'Residual', render: (r) => <SeverityBadge severity={r.residual} /> },
              { key: 'trend', header: 'Trend', render: (r) => <StatusBadge status={r.trend} tone={toneFor(r.trend)} /> },
            ]} />
        </Card>
        <Card className="2xl:col-span-4" title="Risk matrix">
          <RiskMatrix selected={cell} onSelect={setCell} />
        </Card>
      </div>

      <Card id="resilience" className={`scroll-mt-36 ${params.section === 'resilience' ? 'ring-2 ring-accent/40' : ''}`} title="Resilience">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ul className="divide-y divide-line">
              {RESILIENCE.map((m) => (
                <li key={m.id} className="flex items-start gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium" title={m.note}>{m.label}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="num text-[13px] font-semibold">{m.value}</div>
                    <div className="text-[11.5px] text-ink-3">Target {m.target}</div>
                  </div>
                  <div className="w-24 shrink-0 text-right"><StatusBadge status={m.status} tone={m.status === 'On track' ? 'good' : m.status === 'Attention' ? 'warn' : 'crit'} /></div>
                </li>
              ))}
            </ul>
            <div>
              <h3 className="mb-3 text-[13px] font-semibold">Availability, last 30 days</h3>
              <ul className="space-y-3">
                {AVAILABILITY.map((a) => {
                  const below = a.availability < a.target;
                  const scale = (v: number) => ((v - 97) / 3) * 100;
                  return (
                    <li key={a.service}>
                      <div className="mb-1 flex justify-between text-[12.5px]">
                        <span>{a.service}</span>
                        <span className={`num ${below ? 'font-semibold text-warn' : 'text-ink-2'}`}>{a.availability.toFixed(2)}% <span className="font-normal text-ink-3">/ {a.target}%</span> {below ? '▼ below' : '✓'}</span>
                      </div>
                      <div className="relative h-2 rounded-full bg-sunken" aria-hidden>
                        <div className="h-full rounded-full" style={{ width: `${Math.max(2, scale(a.availability))}%`, background: below ? 'rgb(var(--warn))' : 'var(--series-2)' }} />
                        <span className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `${scale(a.target)}%` }} title={`Target ${a.target}%`} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
      </Card>
    </div>
  );
}

function RiskMatrix({ selected, onSelect }: { selected: string | null; onSelect: (c: string | null) => void }) {
  const tone = (s: number) => {
    const r = ratingFromScore(s);
    return r === 'Critical' ? 'bg-crit-soft text-crit' : r === 'High' ? 'bg-warn-soft text-warn' : r === 'Medium' ? 'bg-info-soft text-info' : 'bg-mute-soft text-mute';
  };
  return (
    <div>
      <div className="flex gap-2">
        <div className="flex w-5 items-center justify-center"><span className="-rotate-90 whitespace-nowrap text-[11px] text-ink-3">Likelihood →</span></div>
        <div className="grid flex-1 grid-cols-5 gap-1" role="grid" aria-label="Risk matrix: likelihood by impact">
          {[5, 4, 3, 2, 1].map((l) => [1, 2, 3, 4, 5].map((i) => {
            const here = CYBER_RISKS.filter((r) => r.likelihood === l && r.impact === i);
            const key = `${l}-${i}`;
            const sel = selected === key;
            return (
              <button key={key} role="gridcell" disabled={!here.length} onClick={() => onSelect(sel ? null : key)}
                aria-label={`Likelihood ${l}, impact ${i}, rating ${ratingFromScore(l * i)}: ${here.length} risks`} aria-pressed={sel}
                className={`flex aspect-square flex-col items-center justify-center rounded-md text-[12px] font-semibold ${tone(l * i)} ${sel ? 'ring-2 ring-ink' : ''} ${here.length ? 'cursor-pointer hover:ring-2 hover:ring-ink/40' : 'cursor-default opacity-60'}`}>
                {here.length ? <><span className="num text-[16px]">{here.length}</span><span className="text-[9.5px] font-medium">{here.map((r) => r.id.replace('CR-0', 'R')).join(' ')}</span></> : ''}
              </button>
            );
          }))}
        </div>
      </div>
      <div className="ml-7 mt-1 grid grid-cols-5 text-center text-[11px] text-ink-3">{[1, 2, 3, 4, 5].map((i) => <span key={i}>{i}</span>)}</div>
      <div className="ml-7 text-center text-[11px] text-ink-3">Impact →</div>
      <div className="mt-3 flex flex-wrap gap-2 text-[11.5px]">
        {['Critical', 'High', 'Medium', 'Low'].map((r) => <SeverityBadge key={r} severity={r} />)}
      </div>
    </div>
  );
}

const FLAG_TONE: Record<AdminFlag, string> = {
  'No tracker approval': 'bg-crit-soft text-crit', 'Self-approved': 'bg-crit-soft text-crit',
  'Dormant 90d+': 'bg-warn-soft text-warn', 'Never used': 'bg-warn-soft text-warn',
};
const ADMIN_TIP = `Back-office admin accounts. Each should trace to an approved Access request in the governance tracker (Governance page); the link is checked here. The count and "new" follow the period selector; roles and flags are the position on 31 Dec. Dormant = no sign-in for ${ADMIN_DORMANT_DAYS}+ days. Synthetic data: a live feed from the admin console and tracker is not connected yet.`;

function AdminAccountsCard({ admin, onGov }: { admin: ReturnType<typeof adminAccess>; onGov: (id: string) => void }) {
  const max = Math.max(1, ...admin.byRole.map((r) => r.count));
  const rows = [...admin.rows].sort((a, b) => (b.flags.length ? 1 : 0) - (a.flags.length ? 1 : 0) || Number(a.acc.status !== 'Active') - Number(b.acc.status !== 'Active') || b.acc.createdOn.localeCompare(a.acc.createdOn));
  return (
    <Card className="2xl:col-span-4" bodyClass="p-0" title={<span className="inline-flex items-center gap-2">Admin accounts <PeriodLabel /> <InfoTip text={ADMIN_TIP} wide /></span>}>
      <div data-testid="admin-accounts">
        <div className="grid grid-cols-3 gap-3 border-b border-line px-5 py-4">
          <div><div className="num font-display text-[26px] font-semibold leading-none">{admin.active}</div><div className="mt-1 text-[12px] text-ink-3">active ({admin.disabled} disabled)</div></div>
          <div><div className="num font-display text-[26px] font-semibold leading-none" data-testid="admin-new">{admin.created.length}</div><div className="mt-1 text-[12px] text-ink-3">created in period · {admin.createdYtd.length} this year</div></div>
          <div><div className={`num font-display text-[26px] font-semibold leading-none ${admin.flagged.length ? 'text-crit' : ''}`}>{admin.flagged.length}</div><div className="mt-1 text-[12px] text-ink-3">need review</div></div>
        </div>
        <ul className="space-y-1.5 border-b border-line px-5 py-3" aria-label="Active admin accounts by role">
          {admin.byRole.map((r) => (
            <li key={r.role} className="flex items-center gap-2 text-[12.5px]" data-testid="admin-role">
              <span className="w-24 shrink-0 text-ink-2">{r.role}</span>
              <span className="h-2 flex-1 rounded-full bg-sunken"><span className="block h-2 rounded-full bg-accent" style={{ width: `${(r.count / max) * 100}%` }} /></span>
              <span className="num w-6 text-right font-semibold">{r.count}</span>
            </li>
          ))}
        </ul>
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-[12.5px]">
            <thead className="sticky top-0 bg-sunken text-left text-[11.5px] font-semibold text-ink-2">
              <tr>
                <th className="px-5 py-2" title="Staff account and admin role">Account</th>
                <th className="px-2 py-2" title="Created on, by whom; approved by, with the governance tracker item">Created · approved</th>
                <th className="px-5 py-2" title={`Last sign-in. Flags: no approved tracker item, approved by the creator, dormant ${ADMIN_DORMANT_DAYS}+ days, or never used`}>Last sign-in</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ acc, flags }) => <AdminRow key={acc.id} acc={acc} flags={flags} onGov={onGov} />)}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}

function AdminRow({ acc, flags, onGov }: { acc: AdminAccount; flags: AdminFlag[]; onGov: (id: string) => void }) {
  const off = acc.status !== 'Active';
  return (
    <tr className={`border-t border-line align-top ${off ? 'text-ink-3' : ''}`} data-testid="admin-row" data-flags={flags.join('|')}>
      <td className="px-5 py-2"><span className="block font-medium">{acc.name}</span><span className="block text-[11.5px] text-ink-3">{acc.id} · {acc.role}{off ? ' · Disabled' : ''}</span></td>
      <td className="px-2 py-2">
        <span className="num block whitespace-nowrap">{date(acc.createdOn)}</span>
        <span className="block text-[11.5px] text-ink-3">by {acc.createdBy} · {acc.approvedBy ? <>approved {acc.approvedBy}</> : 'not approved'}{acc.approvalRef && <> · <button type="button" className="font-medium text-accent underline-offset-2 hover:underline" onClick={() => onGov(acc.approvalRef!)}>{acc.approvalRef}</button></>}</span>
      </td>
      <td className="px-5 py-2">
        <span className="num block whitespace-nowrap">{acc.lastSignIn ? date(acc.lastSignIn) : 'Never'}</span>
        {flags.map((f) => <span key={f} className={`mt-1 mr-1 inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ${FLAG_TONE[f]}`}>{f}</span>)}
      </td>
    </tr>
  );
}
