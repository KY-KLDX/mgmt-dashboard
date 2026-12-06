import { AlertTriangle, ArrowRight, ChevronRight, CreditCard, Download, Layers, Target, UserRoundCog, Users, UsersRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { HBars } from '../components/charts/Charts';
import { Funnel } from '../components/charts/Funnel';
import { StatusBadge } from '../components/ui/Badge';
import { ACTIVITY_TABS, ActivityRow } from '../components/ui/ActivityRow';
import { deltaAbs, deltaPct } from '../components/ui/KpiCard';
import { Button, EmptyState, Tabs } from '../components/ui/Primitives';
import { HeroKpi, Panel } from '../components/ui/Showcase';
import { AS_OF, TREND_MONTHS, addDays, monthEnd, monthKey } from '../data/asOf';
import { INVESTORS, TRANSACTIONS } from '../data/investors';
import { int, pct, rm, rmShort } from '../lib/format';
import { activityIn, investorExceptions, type ActivityTab, type InvestorException } from '../lib/selectors/activity';
import { compareDate } from '../lib/selectors/common';
import { FUNNEL_STAGES, bands, verifiedInvestors, funnel, investorActivity, isKycIncomplete, isAmlIncomplete } from '../lib/selectors/investors';
import { useApp } from '../state/AppState';
import { monthlyRevenue, periodFinance, trendSeries } from '../lib/selectors/finance';
import { monthsIn } from '../lib/period';
import { InvestorTable } from './InvestorTable';
import { RiskProfileCard } from './RiskProfile';
import { SubscriptionProgressSection } from './OperationsSections';
import { csv, download } from '../lib/csv';
import { allActivity } from '../lib/selectors/activity';

const SEV: Record<InvestorException['severity'], string> = {
  Critical: 'bg-crit-soft text-crit',
  High: 'bg-warn-soft text-warn',
  Medium: 'bg-info-soft text-info',
  Review: 'bg-violet-soft text-violet',
};

const incompleteAt = (at: string) => INVESTORS.filter((i) => isKycIncomplete(i, at) || isAmlIncomplete(i, at)).length;

export function InvestorsPage() {
  const { period, bands: bandCfg, openDrawer, thresholds, params, setParams, toast } = useApp();
  const showList = (key: string) => {
    setParams({ list: key });
    window.setTimeout(() => document.getElementById('investor-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const [cohort, setCohort] = useState<'period' | 'all'>('period');
  const [tab, setTab] = useState<ActivityTab>('all');

  const at = period.end < AS_OF ? period.end : AS_OF;
  const cmp = compareDate(period);
  const act = verifiedInvestors(at);
  const actPrev = verifiedInvestors(cmp.at);
  // Same "Total subscriptions" figure as the Executive Overview.
  const fin = periodFinance(period, thresholds);
  const cmpFin = period.compare ? periodFinance(period.compare, thresholds) : null;
  const budgetSubs = trendSeries(thresholds).filter((t) => monthsIn(period).includes(t.month)).reduce((a, t) => a + (t.budgetSubs ?? 0), 0);
  const subsLabel = period.compare ? `vs ${period.compare.label.replace(/^same point in /, '').replace(/^(\w{3})\w* (\d{4})$/, '$1 $2')}` : 'vs budget';
  const incomplete = incompleteAt(at);
  const activity = investorActivity(period);
  const prevActivity = period.compare ? investorActivity(period.compare) : null;

  // Eight month-end points for the mini bars.
  const months = TREND_MONTHS.slice(-7);
  const ends = months.map((m) => (monthEnd(m) < AS_OF ? monthEnd(m) : AS_OF));
  // Seven month-end points, the same window as the Executive Overview sparklines.
  const bars = useMemo(() => ({
    active: ends.map((d) => verifiedInvestors(d).length),
    subs: months.map((m) => monthlyRevenue(m, thresholds).subs),
    incomplete: ends.map(incompleteAt),
    failed: months.map((m) => TRANSACTIONS.filter((t) => t.type === 'Top-up' && t.status === 'Failed' && monthKey(t.date) === m).length),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const fun = useMemo(() => funnel(cohort === 'all' ? null : period), [cohort, period]);
  // Latest snapshot (not the period): change shown against 30 days earlier.
  const bandRows = bands(bandCfg, AS_OF, addDays(AS_OF, -30));
  const feed = activityIn(period, tab).slice(0, 7);
  const exceptions = investorExceptions(thresholds);
  const exportActivity = () => download(`kldx-investor-activity-${period.start}-to-${period.end}.csv`, csv([
    ['Date', 'Time', 'Investor ID', 'Type', 'What happened', 'Amount (RM)', 'Needs review'],
    ...allActivity().filter((e) => e.date >= period.start && e.date <= period.end && (tab === 'all' || e.tab === tab))
      .map((e) => [e.date, e.time, e.investorId, e.tag, e.text, e.amount ?? '', e.flag ? 'Yes' : '']),
  ]), toast);
  const exportAlerts = () => download('kldx-account-alerts.csv', csv([
    ['Alert', 'Rule', 'Severity', 'Investor ID'],
    ...exceptions.flatMap((x) => x.ids.map((id) => [x.title, x.rule, x.severity, id])),
  ]), toast);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <HeroKpi compact icon={Users} tone="blue" label="Total subscriptions" value={rmShort(fin.successful)} spark={bars.subs}
          delta={cmpFin ? deltaPct(fin.successful, cmpFin.successful, subsLabel) : deltaPct(fin.successful, budgetSubs, 'vs budget')}
          info={`Successful subscriptions in tranches closed ${period.label}. Same card as the Executive Overview. Budget ${rmShort(budgetSubs)}.`} />
        <HeroKpi compact icon={UsersRound} tone="violet" label="Active investors" value={int(act.length)} spark={bars.active}
          delta={deltaAbs(act.length, actPrev.length, period.compare ? subsLabel : cmp.label, true)}
          info="Fully verified investors (KYC and AML done, account approved). Same card as the Executive Overview." onClick={() => showList('group:verified')} />
        <HeroKpi compact icon={UserRoundCog} tone="amber" label="Onboarding incomplete" value={int(incomplete)} spark={bars.incomplete}
          delta={deltaAbs(incomplete, incompleteAt(cmp.at), period.compare ? subsLabel : cmp.label, false)}
          info="Investors waiting on KYC or AML screening." onClick={() => showList('onboarding')} />
        <HeroKpi compact icon={CreditCard} tone="red" label="Failed deposits" value={int(activity.failed.length)} spark={bars.failed}
          delta={prevActivity ? deltaAbs(activity.failed.length, prevActivity.failed.length, subsLabel, false) : undefined}
          info={`${rm(activity.failedAmount)} failed in ${period.label}. Pending top-ups are excluded.`}
          onClick={() => showList('exception:failed')} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 2xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-2 2xl:col-span-3">
          <RiskProfileCard onFilter={showList} onOpen={(id) => openDrawer({ kind: 'investor', id })} />
        </div>
        <div className="min-w-0 2xl:col-span-5">
          <Panel icon={Target} title="Onboarding funnel" scope={cohort === 'period' ? 'period' : 'snapshot'} info="Status as at the reporting date. KYC then AML. Click a bar to list investors who stopped there."
            actions={<Tabs label="Funnel cohort" value={cohort} onChange={setCohort} tabs={[{ key: 'period', label: 'Registered in period' }, { key: 'all', label: 'All investors' }]} />}>
            <div className="px-6 pb-5">
              {fun[0].count
                ? <Funnel stages={fun} selected={null} onSelect={(s) => s && showList(`funnel:${FUNNEL_STAGES.indexOf(s as (typeof FUNNEL_STAGES)[number])}:${cohort}`)} />
                : <EmptyState title="No registrations in this period" body="Switch to All investors." />}
            </div>
          </Panel>
        </div>
        <div className="min-w-0 2xl:col-span-4">
          <Panel icon={Layers} title="Value bands" scope="snapshot" info={`Current subscriptions by investor value, latest position. Change vs 30 days ago. Concentrated: a band holds at least 50% of value with at most 25% of investors.`}>
            <div className="px-6 pb-5">
              <HBars valueLabel="Current subscribed amount" color="rgb(var(--accent))" onSelect={(k) => showList(`band:${k}`)}
                data={bandRows.map((b) => ({ key: String(b.key), label: b.short, value: b.amount, display: rmShort(b.amount), sub: `${b.count} investors · ${pct(b.share)} of value` }))} />
              <table className="mt-2 w-full text-[12.5px]">
                <caption className="sr-only">Value band segmentation</caption>
                <thead><tr className="bg-sunken text-[11.5px] text-ink-2">
                  <th scope="col" className="rounded-l-md py-1.5 pl-2 text-left font-semibold">Band</th>
                  <th scope="col" className="py-1.5 text-right font-semibold">Investors</th>
                  <th scope="col" className="py-1.5 text-right font-semibold">Amount</th>
                  <th scope="col" className="py-1.5 text-right font-semibold">Share</th>
                  <th scope="col" className="hidden py-1.5 text-right font-semibold min-[1800px]:table-cell">Change</th>
                  <th scope="col" className="rounded-r-md py-1.5 pl-3 text-left font-semibold">Concentration</th>
                </tr></thead>
                <tbody>
                  {bandRows.map((b) => (
                    <tr key={b.key} className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-sunken/60" onClick={() => showList(`band:${b.key}`)}>
                      <th scope="row" className="whitespace-nowrap py-1.5 pl-2 text-left font-semibold" title={b.label}>{b.short}</th>
                      <td className="num py-1.5 text-right">{b.count}</td>
                      <td className="num whitespace-nowrap py-1.5 text-right">{rm(b.amount)}</td>
                      <td className="num py-1.5 text-right">{pct(b.share)}</td>
                      <td className="num hidden whitespace-nowrap py-1.5 text-right text-ink-2 min-[1800px]:table-cell">{b.count - b.prevCount >= 0 ? '+' : '−'}{Math.abs(b.count - b.prevCount)} inv</td>
                      <td className="py-1.5 pl-3">{b.concentrated ? <StatusBadge status="Concentrated" tone="warn" /> : <StatusBadge status="Normal" tone="mute" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-12">
        <div className="min-w-0 2xl:col-span-7">
          <Panel icon={Users} iconTile="violet" title="Recent investor activity" scope="period" info="Everything investors (or the back office) did in the selected period: onboarding steps, subscriptions, deposits, withdrawals and profile changes. Profile changes name the field only, never the value."
            actions={<><Tabs label="Activity type" value={tab} onChange={setTab} tabs={ACTIVITY_TABS} /><IconDownload label="Download activity CSV" onClick={exportActivity} /></>}>
            <div className="flex flex-1 flex-col">
              <div className="mx-3 divide-y divide-line">
                {feed.length ? feed.map((e) => <ActivityRow key={e.id} e={e} onOpen={() => openDrawer({ kind: 'investor', id: e.investorId })} />)
                  : <EmptyState title="No activity of this type" body="Try another tab or period." />}
              </div>
              <div className="mt-auto px-6 pb-4 pt-2">
                <Button size="sm" variant="ghost" className="-ml-3 font-semibold text-accent" onClick={() => openDrawer({ kind: 'investorList', id: 'activity:all' })}>
                  View all activity <ArrowRight size={14} aria-hidden />
                </Button>
              </div>
            </div>
          </Panel>
        </div>
        <div className="min-w-0 2xl:col-span-5">
          <Panel icon={AlertTriangle} iconTile="red" title="Account alerts" scope="snapshot" info="Account-behaviour signals and onboarding issues that need follow-up, most urgent first. Rules are illustrative prototype thresholds."
            actions={<><IconDownload label="Download alerts CSV" onClick={exportAlerts} /><Button size="sm" variant="ghost" className="font-semibold text-accent" onClick={() => showList('exception:all')}>View all alerts <ArrowRight size={14} aria-hidden /></Button></>}>
            <ol className="px-4 pb-3">
              {exceptions.map((x, i) => (
                <li key={x.key}>
                  <button onClick={() => showList(`exception:${x.key}`)} disabled={!x.count}
                    className={`flex w-full items-center gap-3 rounded-lg px-2 py-3.5 text-left hover:bg-sunken/70 disabled:opacity-50 ${i ? 'border-t border-line' : ''}`}>
                    <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sunken text-[14px] font-semibold">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">{x.title}</span>
                      <span className="block text-[12px] text-ink-3">{x.rule}</span>
                    </span>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${SEV[x.severity]}`}>{x.severity}</span>
                    <span className="num w-16 shrink-0 text-right text-[13px] text-ink-2">{x.count} item{x.count === 1 ? '' : 's'}</span>
                    <ChevronRight size={15} className="shrink-0 text-ink-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>

      <SubscriptionProgressSection focus={params.tranche ?? ''} />
      <InvestorTable listKey={params.list ?? ''} onClearList={() => setParams({})} />
    </div>
  );
}
function IconDownload({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} title={label}
      className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-ink-2 hover:bg-sunken hover:text-ink"><Download size={15} aria-hidden /></button>
  );
}
