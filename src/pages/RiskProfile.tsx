import { ArrowRight, ChevronRight, ShieldAlert, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { useDismiss } from '../components/ui/ExportMenu';
import { Panel } from '../components/ui/Showcase';
import { INVESTORS } from '../data/investors';
import { riskProfileFor, type RiskLevel3 } from '../data/riskProfiles';
import { int, pct } from '../lib/format';
import { investorLabel } from '../lib/identity';

const LEVELS: { level: RiskLevel3; color: string; key: string }[] = [
  { level: 'Pending', color: 'rgb(var(--ink-3) / 0.35)', key: 'risk:pending' },
  { level: 'Low', color: 'rgb(var(--accent) / 0.22)', key: 'risk:low' },
  { level: 'Medium', color: 'rgb(var(--accent) / 0.55)', key: 'risk:medium' },
  { level: 'High', color: 'rgb(var(--accent))', key: 'risk:high' },
];
const POP_MAX = 6;
const levelName = (l: RiskLevel3) => (l === 'Pending' ? 'Pending review' : l);

/** Synthetic AML/CDD risk rating distribution. Each level (and the ring) opens a short list of the investors in it. */
export function RiskProfileCard({ onFilter, onOpen, compact = false }: { onFilter: (key: string) => void; onOpen: (id: string) => void; compact?: boolean }) {
  const [hover, setHover] = useState<RiskLevel3 | null>(null);
  const [pop, setPop] = useState<string | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  useDismiss(popRef, pop !== null, () => setPop(null));
  // Only screened investors (KYC done) have, or are waiting for, a rating.
  const all = INVESTORS.map((i) => ({ inv: i, r: riskProfileFor(i.id) }));
  const profiles = all.filter((p) => p.r.level !== 'Not screened');
  const unscreened = all.length - profiles.length;
  const data = LEVELS.map((l) => ({ ...l, n: profiles.filter((p) => p.r.level === l.level).length }));
  const total = profiles.length;
  const review = profiles.filter((p) => p.r.review === 'Pending review');
  const ring = compact ? 'h-[120px] w-[120px]' : 'h-[150px] w-[150px]';

  const popList = pop === 'risk:review'
    ? { title: 'High risk · awaiting enhanced review', items: review }
    : (() => { const d = data.find((x) => x.key === pop); return d ? { title: `${levelName(d.level)} · ${d.n} investors`, items: profiles.filter((p) => p.r.level === d.level) } : null; })();
  const toggle = (key: string) => setPop((p) => (p === key ? null : key));

  return (
    <Panel icon={ShieldAlert} title="Risk rating" scope="snapshot"
      info="Risk rating from watchlist screening (not the investor's risk tolerance). Pending review = AML screening done or running, but compliance has not yet set the rating. The number in the ring is high-risk investors awaiting an enhanced review. Investors who have not finished KYC are not screened yet and are left out. Click a level or the ring to see who is in it. Synthetic rating from PEP connection, high-risk jurisdiction, unclear source of funds and complex ownership. Illustrative only: not KLDX's risk methodology.">
      <div ref={popRef} className={`relative flex flex-1 flex-col ${popList ? 'min-h-[280px]' : ''} ${compact ? 'px-5 pb-4' : 'px-6 pb-5'}`}>
        <div className={`flex items-center ${compact ? 'gap-4' : 'gap-5'}`}>
          <button onClick={() => toggle('risk:review')} aria-expanded={pop === 'risk:review'} aria-haspopup="dialog"
            aria-label={`${review.length} high-risk investors need an enhanced review. Show who.`}
            className={`relative ${ring} shrink-0 rounded-full`}>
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
                <span className={`num block font-display ${compact ? 'text-[28px]' : 'text-[32px]'} font-semibold leading-none ${review.length ? 'text-crit' : ''}`}>{review.length}</span>
                <span className={`mt-0.5 block ${compact ? 'text-[11px]' : 'text-[12px]'} leading-tight text-ink-2`}>high-risk<br />to review</span>
              </span>
            </span>
          </button>
          <ul className="min-w-0 flex-1 divide-y divide-line">
            {data.map((d) => (
              <li key={d.level}>
                <button onClick={() => toggle(d.key)} onMouseEnter={() => setHover(d.level)} onMouseLeave={() => setHover(null)}
                  aria-expanded={pop === d.key} aria-haspopup="dialog" title={`${d.n} investors · ${pct(d.n / total, 0)}`}
                  className={`-mx-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-2 text-left ${hover === d.level || pop === d.key ? 'bg-sunken' : ''}`}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
                  <span className="min-w-0 flex-1 text-[13px] leading-tight">{levelName(d.level)}</span>
                  <span className={`num font-display ${compact ? 'text-[16px]' : 'text-[18px]'} font-semibold`}>{d.n}</span>
                  {!compact && <span className="num w-9 text-right text-[12px] text-ink-3">{pct(d.n / total, 0)}</span>}
                  <ChevronRight size={14} className="shrink-0 text-ink-3" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-3 text-[11.5px] text-ink-3" data-testid="risk-unscreened">Rated: {int(profiles.length)} screened investors. {int(unscreened)} more have not finished KYC, so are not screened yet.</p>
        {popList && (
          <div role="dialog" aria-label={popList.title} data-testid="risk-popover"
            className="absolute inset-x-3 top-0 z-30 max-h-full overflow-y-auto rounded-xl border border-line bg-surface p-3 shadow-lift">
            <div className="mb-1 flex items-center gap-2">
              <span className="min-w-0 flex-1 text-[12.5px] font-semibold">{popList.title}</span>
              <button onClick={() => setPop(null)} aria-label="Close" className="rounded p-0.5 text-ink-3 hover:text-ink"><X size={14} aria-hidden /></button>
            </div>
            {popList.items.length ? (
              <ul className="divide-y divide-line">
                {popList.items.slice(0, POP_MAX).map(({ inv, r }) => (
                  <li key={inv.id}>
                    <button onClick={() => { setPop(null); onOpen(inv.id); }} title={r.factors.join(' · ') || undefined}
                      className="flex w-full items-center gap-2 py-1.5 text-left hover:opacity-80">
                      <span className="num min-w-0 flex-1 truncate text-[13px] font-semibold">{investorLabel(inv)}</span>
                      <span className="truncate text-[11.5px] text-ink-3">{r.review === 'Pending review' ? 'Enhanced review due' : r.level === 'Pending' ? 'Rating not set' : r.factors[0] ?? `${r.level} risk`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="py-1 text-[13px] text-ink-3">No investors here.</p>}
            {popList.items.length > 0 && (
              <button onClick={() => { const k = pop!; setPop(null); onFilter(k); }}
                className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline">
                {popList.items.length > POP_MAX ? `Show all ${popList.items.length} in table` : 'Show in table'} <ArrowRight size={13} aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
