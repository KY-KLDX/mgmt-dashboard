import { AlertTriangle, ArrowRight, CreditCard, Target, UserRoundCog, Users, UsersRound } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DropoffWaterfall } from '../components/charts/DropoffWaterfall';
import { ACTIVITY_TABS, ActivityRow } from '../components/ui/ActivityRow';
import { deltaAbs, deltaPct } from '../components/ui/KpiCard';
import { Button, EmptyState, Pager, Tabs, usePaged } from '../components/ui/Primitives';
import { HeroKpi, Panel } from '../components/ui/Showcase';
import { AS_OF, TREND_MONTHS, monthEnd, monthKey } from '../data/asOf';
import { INVESTORS, TRANSACTIONS } from '../data/investors';
import { int, rm, rmShort } from '../lib/format';
import { ALERT_GROUPS, activityIn, investorExceptions, type ActivityTab, type AlertGroup, type InvestorException } from '../lib/selectors/activity';
import { compareDate } from '../lib/selectors/common';
import { verifiedInvestors, funnel, investorActivity, isKycIncomplete, isAmlIncomplete } from '../lib/selectors/investors';
import { useApp } from '../state/AppState';
import { monthlyRevenue, periodFinance, trendSeries } from '../lib/selectors/finance';
import { monthsIn } from '../lib/period';
import { InvestorTable } from './InvestorTable';
import { RiskProfileCard } from './RiskProfile';
import { SubscriptionProgressSection } from './OperationsSections';
import { UpcomingPaymentsPanel } from './UpcomingPayments';
import { ExportMenu } from '../components/ui/ExportMenu';
import { activityExport, alertsExport } from '../lib/selectors/exports';

const SEV: Record<InvestorException['severity'], string> = {
  Critical: 'bg-crit-soft text-crit',
  High: 'bg-warn-soft text-warn',
  Medium: 'bg-info-soft text-info',
  Review: 'bg-violet-soft text-violet',
};

const SPAN: Record<number, string> = { 3: 'xl:col-span-3', 4: 'xl:col-span-4', 5: 'xl:col-span-5', 6: 'xl:col-span-6', 7: 'xl:col-span-7', 8: 'xl:col-span-8', 12: 'xl:col-span-12' };

const incompleteAt = (at: string) => INVESTORS.filter((i) => isKycIncomplete(i, at) || isAmlIncomplete(i, at)).length;

export function InvestorsPage() {
  const { period, openDrawer, thresholds, params, setParams } = useApp();
  const showList = (key: string) => {
    setParams(params.layout ? { list: key, layout: params.layout } : { list: key });
    window.setTimeout(() => document.getElementById('investor-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const [cohort, setCohort] = useState<'period' | 'all'>('all');
  const [tab, setTab] = useState<ActivityTab>('all');
  const [alertTab, setAlertTab] = useState<'all' | AlertGroup>('all');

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
  const feed = usePaged(activityIn(period, tab), 6, `${tab}|${period.start}|${period.end}`);
  const exceptions = investorExceptions(thresholds);
  const SEV_RANK = { Critical: 0, High: 1, Medium: 2, Review: 3 } as const;
  // Most urgent first: severity, then the number of items.
  const shownAlerts = exceptions.filter((x) => alertTab === 'all' || x.group === alertTab)
    .sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.count - a.count);
  const alertPage = usePaged(shownAlerts, 6, alertTab);
  const reached = fun[fun.length - 1].count;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <HeroKpi compact icon={Users} tone="blue" label="Total subscriptions" value={rmShort(fin.successful)} spark={bars.subs}
          delta={cmpFin ? deltaPct(fin.successful, cmpFin.successful, subsLabel) : deltaPct(fin.successful, budgetSubs, 'vs budget')}
          info={`Successful subscriptions in tranches closed ${period.label}. Same card as the Executive Overview. Budget ${rmShort(budgetSubs)}.`} />
        <HeroKpi compact icon={UsersRound} tone="violet" label="Fully verified investors" value={int(act.length)} spark={bars.active}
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

      {(() => {
        const payments = <UpcomingPaymentsPanel />;
        const risk = (wide: boolean) => <RiskProfileCard compact={!wide} onFilter={showList} onOpen={(id) => openDrawer({ kind: 'investor', id })} />;
        const funnelPanel = (
          <Panel icon={Target} title="Onboarding funnel" scope={cohort === 'period' ? 'period' : 'snapshot'} info="Where investors stop between registering and holding tokens now. Steps are sequential: Email verified, then KYC, then AML, approval, first deposit, first investment (an allocation or a secondary-market buy; a top-up alone doesn't count), and still holding tokens today. True scale. Click a red step to list the investors who stopped there."
            actions={<Tabs label="Funnel cohort" value={cohort} onChange={setCohort} tabs={[{ key: 'all', label: 'All investors' }, { key: 'period', label: 'Registered in period' }]} />}>
            <div className="px-6 pb-5">
              {fun[0].count ? (
                <>
                  <p className="mb-1 flex flex-wrap items-baseline gap-x-2 text-[13px] text-ink-2" data-testid="funnel-headline">
                    <span className="num font-display text-[22px] font-semibold text-ink">{int(reached)} of {int(fun[0].count)}</span> hold tokens now
                    <span className="font-semibold text-crit">· {int(fun[0].count - reached)} stopped</span>
                  </p>
                  <DropoffWaterfall stages={fun} onStop={(k) => showList(`funnel:${k}:${cohort}`)} />
                </>
              ) : <EmptyState title="No registrations in this period" body="Switch to All investors." />}
            </div>
          </Panel>
        );
        const activityPanel = (
          <Panel icon={Users} iconTile="violet" title="Recent investor activity" scope="period" info="Everything investors (or the back office) did in the selected period: onboarding steps, subscriptions, deposits, withdrawals, secondary trades, redemptions and profile changes. Profile changes name the field only, never the value."
            actions={<ExportMenu label="Download activity" note="All rows in this tab and period" table={() => activityExport(period, tab)} />}>
            <div className="px-6 pb-2"><Tabs label="Activity type" value={tab} onChange={setTab} tabs={ACTIVITY_TABS} dense /></div>
            <div className="flex flex-1 flex-col">
              <div className="mx-3 divide-y divide-line">
                {feed.total ? feed.rows.map((e) => <ActivityRow compact key={e.id} e={e} onOpen={() => openDrawer({ kind: 'investor', id: e.investorId })} />)
                  : <EmptyState title="No activity of this type" body="Try another tab or period." />}
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 px-6 pb-4 pt-2">
                <Button size="sm" variant="ghost" className="-ml-3 font-semibold text-accent" onClick={() => openDrawer({ kind: 'investorList', id: 'activity:all' })}>
                  View all activity <ArrowRight size={14} aria-hidden />
                </Button>
                <Pager label="Activity pages" {...feed} />
              </div>
            </div>
          </Panel>
        );
        const alertsPanel = (ruleCol: boolean) => (
          <Panel icon={AlertTriangle} iconTile="red" title="Account alerts" scope="snapshot" info="Anomalies (things the platform should have blocked, or account-takeover patterns), surveillance (trading and money-movement patterns), AML / KYC follow-ups and payment failures, most urgent first. Rules are illustrative prototype thresholds."
            actions={<ExportMenu label="Download alerts" note="All alerts in this tab, one row per investor" table={() => alertsExport(thresholds, alertTab)} />}>
            <div className="px-6 pb-2"><Tabs label="Alert type" value={alertTab} onChange={setAlertTab} tabs={ALERT_GROUPS} dense /></div>
            <div className="flex flex-1 flex-col px-4 pb-2">
              <table className="w-full text-[13px]">
                <caption className="sr-only">Account alerts</caption>
                <thead><tr className="bg-sunken text-[11.5px] text-ink-2">
                  <th scope="col" className="rounded-l-md py-1.5 pl-2 text-left font-semibold">Alert</th>
                  {ruleCol && <th scope="col" className="hidden py-1.5 pr-3 text-left font-semibold sm:table-cell">Rule</th>}
                  <th scope="col" className="py-1.5 text-left font-semibold">Severity</th>
                  <th scope="col" className="rounded-r-md py-1.5 pr-2 text-right font-semibold">Items</th>
                </tr></thead>
                <tbody>
                  {alertPage.rows.map((x) => (
                    <tr key={x.key} onClick={x.count ? () => showList(`exception:${x.key}`) : undefined} title={x.rule}
                      className={`border-b border-line/60 last:border-0 ${x.count ? 'cursor-pointer hover:bg-sunken/60' : 'opacity-50'}`}>
                      <th scope="row" className="py-2.5 pl-2 pr-2 text-left font-semibold">
                        {x.count ? <button className="text-left" onClick={(e) => { e.stopPropagation(); showList(`exception:${x.key}`); }}>{x.title}</button> : x.title}
                      </th>
                      {ruleCol && <td className="hidden py-2.5 pr-3 text-[12px] leading-snug text-ink-2 sm:table-cell">{x.rule}</td>}
                      <td className="py-2.5"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${SEV[x.severity]}`}>{x.severity}</span></td>
                      <td className="num py-2.5 pr-2 text-right">{x.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pb-2 pt-2">
                <Button size="sm" variant="ghost" className="font-semibold text-accent" onClick={() => showList('exception:all')}>View all alerts <ArrowRight size={14} aria-hidden /></Button>
                <Pager label="Alert pages" {...alertPage} />
              </div>
            </div>
          </Panel>
        );
        // Layout options for review (hidden ?layout=a|b|c|d). Default is the current layout until one is chosen.
        const rows: Record<string, [ReactNode, number][][]> = {
          a: [[[funnelPanel, 7], [activityPanel, 5]], [[payments, 5], [risk(true), 7]], [[alertsPanel(true), 12]]],
          b: [[[funnelPanel, 5], [payments, 3], [risk(false), 4]], [[activityPanel, 6], [alertsPanel(true), 6]]],
          c: [[[funnelPanel, 6], [activityPanel, 6]], [[payments, 3], [risk(false), 4], [alertsPanel(false), 5]]],
          d: [[[funnelPanel, 8], [risk(false), 4]], [[activityPanel, 7], [payments, 5]], [[alertsPanel(true), 12]]],
          current: [[[payments, 3], [risk(false), 4], [funnelPanel, 5]], [[activityPanel, 6], [alertsPanel(true), 6]]],
        };
        const layout = rows[params.layout ?? ''] ?? rows.current;
        return layout.map((row, r) => (
          <div key={r} className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-12" data-testid={`ops-row-${r}`}>
            {row.map(([node, span], c) => (
              <div key={c} className={`min-w-0 ${SPAN[span]} ${row.length === 3 && c === row.length - 1 ? 'lg:col-span-2' : ''} ${row.length === 1 ? 'lg:col-span-2' : ''}`}>{node}</div>
            ))}
          </div>
        ));
      })()}

      <SubscriptionProgressSection focus={params.tranche ?? ''} />
      <InvestorTable listKey={params.list ?? ''} onClearList={() => setParams({})} />
    </div>
  );
}
