// Executive Overview: revenue against the P&L budget, and where revenue comes from by product.
import { Coins, PieChart as PieIcon } from 'lucide-react';
import { useState } from 'react';
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TipBox } from '../components/charts/Charts';
import { Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { AS_OF, FY_START, daysBetween, monthKey, isMonthToDate } from '../data/asOf';
import { FY_MONTHS, revenueBudget } from '../data/pnl';
import { monthLabel, pct, rm, rmAxis, rmCompact } from '../lib/format';
import { circulationByProduct, feesByMonth, periodRevenue, revenueByProduct } from '../lib/selectors/fees';
import { useApp } from '../state/AppState';

/** Year-to-date revenue, full-year budget and a straight-line forecast (YTD ÷ months elapsed × 12). */
export function revenueVsTarget(th: Parameters<typeof feesByMonth>[0]) {
  const cur = monthKey(AS_OF);
  const rows = feesByMonth(th, FY_MONTHS).map((r) => ({
    month: r.month as string, label: monthLabel(r.month as string, false),
    revenue: (r.month as string) <= cur ? (r.total as number) : null,
    budget: revenueBudget(r.month as string), current: isMonthToDate(r.month as string),
  }));
  const ytd = rows.reduce((a, r) => a + (r.revenue ?? 0), 0);
  const fyBudget = rows.reduce((a, r) => a + r.budget, 0);
  const monthsElapsed = (daysBetween(FY_START, AS_OF) + 1) / (365 / 12);
  const forecast = (ytd / monthsElapsed) * 12;
  return { rows, ytd, fyBudget, forecast };
}

export function RevenueTargetPanel() {
  const { thresholds, navigate, period } = useApp();
  const { rows, ytd, fyBudget, forecast } = revenueVsTarget(thresholds);
  const sel = periodRevenue(thresholds, period.start, period.end);
  const inPeriod = (m: string) => sel.months.includes(m);
  const done = ytd / fyBudget;
  const fc = forecast / fyBudget;
  const scale = Math.max(1, fc) * 1.04;
  return (
    <Panel icon={Coins} title="Revenue vs target" scope="period"
      info="All fees earned each month in 2026 against the monthly revenue budget from the P&L. The chart always shows the whole year; the months in the selected period are highlighted, and the line under the chart totals them. The budget is synthetic and was scaled to the imported investor book, so % of target is illustrative, not a real result. Forecast = year to date ÷ months elapsed × 12.">
      <div className="px-6 pb-5">
        <div className="h-[220px]" role="img" aria-label={`Monthly revenue in 2026 against budget. ${rmCompact(ytd)} so far of ${rmCompact(fyBudget)} full-year target.`}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} onClick={() => navigate({ page: 'finance' })}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11.5, fill: 'var(--axis)' }} interval="preserveStartEnd" />
              <YAxis tickFormatter={rmAxis} tickLine={false} axisLine={false} width={64} tick={{ fontSize: 11.5, fill: 'var(--axis)' }} />
              <Tooltip cursor={{ fill: 'rgb(var(--sunken))' }} content={({ active, payload }) => {
                const r = active && payload?.[0]?.payload as (typeof rows)[number] | undefined;
                if (!r) return null;
                return <TipBox title={`${monthLabel(r.month)}${r.current ? ' (to date)' : ''}`} rows={[
                  ...(r.revenue !== null ? [{ label: 'Revenue', value: rm(r.revenue), color: 'rgb(var(--accent))' }] : []),
                  { label: 'Budget', value: rm(r.budget), color: 'rgb(var(--ink-2))', dashed: true },
                  ...(r.revenue !== null && !r.current ? [{ label: 'vs budget', value: `${r.revenue >= r.budget ? '+' : ''}${rm(r.revenue - r.budget)}` }] : []),
                ]} />;
              }} />
              <Bar dataKey="revenue" name="Revenue" radius={[3, 3, 0, 0]} maxBarSize={30} isAnimationActive={false}>
                {rows.map((r) => <Cell key={r.month} fill="rgb(var(--accent))" fillOpacity={(inPeriod(r.month) ? 1 : 0.32) * (r.current ? 0.6 : 1)} />)}
              </Bar>
              <Line dataKey="budget" name="Budget" type="step" stroke="rgb(var(--ink-2))" strokeDasharray="5 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 text-[12px] text-ink-2">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-accent" />Revenue</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-ink-2" />Monthly budget</span>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-sunken px-3 py-2 text-[13px]" data-testid="period-revenue">
          <span><span className="text-ink-2">{period.label}:</span> <span className="num font-semibold">{rm(sel.revenue)}</span>{sel.budget !== null && <span className="text-ink-2"> of {rm(sel.budget)} budget</span>}</span>
          {sel.budget ? <span className="num font-semibold">{pct(sel.revenue / sel.budget, 0)} of budget</span> : <span className="text-[12px] text-ink-3">Budget is monthly: pick whole months to compare</span>}
        </div>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 text-[13px]" data-testid="ytd-line">
          <span><span className="num font-display text-[22px] font-semibold">{rmCompact(ytd)}</span> <span className="text-ink-2">of {rmCompact(fyBudget)} target this year</span></span>
          <span className="num font-semibold">{pct(done, 0)} · forecast {pct(fc, 0)}</span>
        </div>
        <div className="relative mt-2 h-5 rounded-md bg-sunken" role="img" aria-label={`${pct(done, 0)} of the full-year target reached; forecast ${pct(fc, 0)}.`}>
          <span className="absolute inset-y-0 left-0 rounded-md bg-accent" style={{ width: `${(Math.min(done, scale) / scale) * 100}%` }} />
          <span className="absolute -bottom-1 -top-1 w-0.5 bg-ink" style={{ left: `${(1 / scale) * 100}%` }} title="Full-year target" />
          <span className="absolute -bottom-1.5 -top-1.5 border-l-2 border-dashed border-ink-2" style={{ left: `${(fc / scale) * 100}%` }} title={`Forecast ${rmCompact(forecast)}`} />
        </div>
        <div className="mt-1.5 text-right text-[11.5px] text-ink-3">Solid tick = full-year target · dashed = forecast {rmCompact(forecast)}</div>
      </div>
    </Panel>
  );
}

const PRODUCT_COLOR = ['var(--fee-1)', 'var(--fee-2)', 'var(--fee-3)', 'var(--fee-4)'];

export function ByProductPanel() {
  const { thresholds, period } = useApp();
  const [mode, setMode] = useState<'revenue' | 'circulation'>('revenue');
  const data = mode === 'revenue' ? revenueByProduct(thresholds, period.start, period.end) : circulationByProduct(thresholds);
  const total = data.reduce((a, d) => a + d.amount, 0);
  return (
    <Panel icon={PieIcon} title="By product" scope={mode === 'revenue' ? 'period' : 'snapshot'} info="Revenue: all fees earned in the selected period, by the product of the tranche. In circulation now: face value of issued tokens not yet matured, as at the latest date (the period picker does not change it). Secondary trading is not a product."
      actions={<Tabs label="Measure" value={mode} onChange={setMode} tabs={[{ key: 'revenue', label: 'Revenue' }, { key: 'circulation', label: 'In circulation now' }]} />}>
      <div className="flex flex-1 flex-col items-center gap-6 px-6 pb-6 sm:flex-row">
        <div className="relative h-[180px] w-[180px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="amount" nameKey="product" innerRadius="70%" outerRadius="98%" startAngle={90} endAngle={-270} stroke="rgb(var(--surface))" strokeWidth={2} isAnimationActive={false}>
                {data.map((d, i) => <Cell key={d.product} fill={PRODUCT_COLOR[i]} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <span>
              <span className="num block font-display text-[22px] font-semibold leading-none">{rmCompact(total)}</span>
              <span className="mt-1 block text-[12.5px] text-ink-2">{mode === 'revenue' ? 'revenue' : 'in circulation now'}</span>
            </span>
          </div>
        </div>
        <ul className="w-full flex-1 divide-y divide-line">
          {data.map((d, i) => (
            <li key={d.product} className="flex items-center gap-3 py-2">
              <span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: PRODUCT_COLOR[i] }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px]">{d.product}</span>
                <span className="num block text-[12px] text-ink-3">{rmCompact(d.amount)}</span>
              </span>
              <span className="num shrink-0 text-right font-display text-[20px] font-semibold">{pct(total ? d.amount / total : 0, 0)}</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
