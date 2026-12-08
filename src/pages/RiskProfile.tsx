import { ChevronRight, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { Panel } from '../components/ui/Showcase';
import { INVESTORS } from '../data/investors';
import { riskProfileFor, type RiskLevel3 } from '../data/riskProfiles';
import { pct } from '../lib/format';
import { investorLabel } from '../lib/identity';

const LEVELS: { level: RiskLevel3; color: string; key: string }[] = [
  { level: 'Pending', color: 'rgb(var(--ink-3) / 0.35)', key: 'risk:pending' },
  { level: 'Low', color: 'rgb(var(--accent) / 0.22)', key: 'risk:low' },
  { level: 'Medium', color: 'rgb(var(--accent) / 0.55)', key: 'risk:medium' },
  { level: 'High', color: 'rgb(var(--accent))', key: 'risk:high' },
];

/** Synthetic AML/CDD risk rating distribution; High-risk investors awaiting review are listed for follow-up. */
export function RiskProfileCard({ onFilter, onOpen, compact = false }: { onFilter: (key: string) => void; onOpen: (id: string) => void; compact?: boolean }) {
  const [hover, setHover] = useState<RiskLevel3 | null>(null);
  const profiles = INVESTORS.map((i) => ({ inv: i, r: riskProfileFor(i.id) }));
  const data = LEVELS.map((l) => ({ ...l, n: profiles.filter((p) => p.r.level === l.level).length }));
  const total = profiles.length;
  const pending = profiles.filter((p) => p.r.review === 'Pending review');
  const shown = compact ? pending.slice(0, 3) : pending;
  const ring = compact ? 'h-[96px] w-[96px]' : 'h-[150px] w-[150px]';

  return (
    <Panel icon={ShieldAlert} title="Risk rating" scope="snapshot"
      info="Risk rating from watchlist screening (not the investor's risk tolerance). Pending review = AML screening done or running, but compliance has not yet set the rating. The number in the ring is high-risk investors awaiting an enhanced review. Synthetic rating from PEP connection, high-risk jurisdiction, unclear source of funds and complex ownership. High-risk investors need an enhanced review. Illustrative only: not KLDX's risk methodology.">
      <div className={`flex flex-1 flex-col ${compact ? 'gap-3 px-5 pb-4' : 'gap-4 px-6 pb-5'}`}>
        <div className={`flex items-center ${compact ? 'gap-3' : 'gap-5'}`}>
          <button onClick={() => onFilter('risk:review')} aria-label={`${pending.length} high-risk investors need an enhanced review. Show them in the table.`}
            className={`relative ${ring} shrink-0`}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="n" nameKey="level" innerRadius="72%" outerRadius="98%" startAngle={90} endAngle={-270}
                  stroke="rgb(var(--surface))" strokeWidth={2} isAnimationActive={false}
                  onMouseEnter={(_, i) => setHover(data[i].level)} onMouseLeave={() => setHover(null)}>
                  {data.map((d) => <Cell key={d.level} fill={d.color} fillOpacity={hover && hover !== d.level ? 0.25 : 1} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <span className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <span>
                <span className={`num block font-display ${compact ? 'text-[24px]' : 'text-[32px]'} font-semibold leading-none ${pending.length ? 'text-crit' : ''}`}>{pending.length}</span>
                <span className={`mt-0.5 block ${compact ? 'text-[10.5px]' : 'text-[12px]'} leading-tight text-ink-2`}>high-risk<br />to review</span>
              </span>
            </span>
          </button>
          <ul className="min-w-0 flex-1 divide-y divide-line">
            {data.map((d) => (
              <li key={d.level}>
                <button onClick={() => onFilter(d.key)} onMouseEnter={() => setHover(d.level)} onMouseLeave={() => setHover(null)}
                  title={`${d.n} investors · ${pct(d.n / total, 0)}`}
                  className={`-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 ${compact ? 'py-1.5' : 'py-2'} text-left ${hover === d.level ? 'bg-sunken' : ''}`}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
                  <span className={`min-w-0 flex-1 leading-tight ${compact ? 'text-[12.5px]' : 'text-[13px]'}`}>{d.level === 'Pending' ? 'Pending review' : d.level}</span>
                  <span className={`num font-display ${compact ? 'text-[15px]' : 'text-[18px]'} font-semibold`}>{d.n}</span>
                  {!compact && <span className="num w-9 text-right text-[12px] text-ink-3">{pct(d.n / total, 0)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="mb-1 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-3">Awaiting review</div>
          {pending.length ? (
            <ul className="divide-y divide-line">
              {shown.map(({ inv, r }) => (
                <li key={inv.id}>
                  <button onClick={() => onOpen(inv.id)} title={r.factors.join(' · ')} className="flex w-full items-center gap-2 py-2 text-left hover:opacity-80">
                    <span className="num min-w-0 flex-1 truncate text-[13px] font-semibold">{investorLabel(inv)}</span>
                    <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">High</span>
                    <ChevronRight size={14} className="shrink-0 text-ink-3" aria-hidden />
                  </button>
                </li>
              ))}
              {pending.length > shown.length && (
                <li><button onClick={() => onFilter('risk:review')} className="py-2 text-[12.5px] font-semibold text-accent hover:underline">+{pending.length - shown.length} more</button></li>
              )}
            </ul>
          ) : <p className="text-[13px] text-ink-3">No high-risk reviews pending.</p>}
        </div>
      </div>
    </Panel>
  );
}
