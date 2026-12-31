import { useWidth } from '../../hooks/useWidth';
import { useState } from 'react';
import { int, pct } from '../../lib/format';
import type { FunnelStage } from '../../lib/selectors/investors';

/** What a person who stopped between stage k-1 and k did not do. */
const STOPPED = ['Email not verified', 'Didn’t pass KYC', 'Didn’t clear AML', 'Not approved', 'Didn’t deposit', 'Never invested', 'Sold or matured out'];
const STEP = ['Email', 'KYC', 'AML', 'Approval', 'Deposit', 'Invest', 'Exited'];

/**
 * Onboarding drop-off waterfall: a full bar for everyone registered, a red step down for each stage's
 * losses, and a final bar for those who made it. True scale (no cut axis); the largest loss is solid red.
 * `onStop(k)` lists the investors who stopped at funnel stage k.
 */
export function DropoffWaterfall({ stages, onStop }: { stages: FunnelStage[]; onStop: (stageIndex: number) => void }) {
  const { ref, width: W } = useWidth(560);
  const start = stages[0].count;
  const end = stages[stages.length - 1].count;
  const losses = stages.slice(1).map((s, i) => ({ k: i, n: stages[i].count - s.count, hi: stages[i].count, lo: s.count }));
  const top = Math.max(1, ...losses.map((l) => l.n));
  // Solid red only when one or two steps stand out; if most steps tie, none is singled out.
  const ties = losses.filter((l) => l.n === top).length;
  const isTop = (n: number) => n === top && ties <= 2;
  const cols = [
    { label: 'Registered', hi: start, lo: 0, kind: 'total' as const, n: start, k: -1 },
    ...losses.map((l) => ({ label: STEP[l.k] ?? stages[l.k + 1].stage, hi: l.hi, lo: l.lo, kind: isTop(l.n) ? ('top' as const) : ('loss' as const), n: l.n, k: l.k })),
    { label: 'Holding', hi: end, lo: 0, kind: 'total' as const, n: end, k: stages.length - 1 },
  ];
  const H = 236, L = 40, B = 38, T = 20;
  const max = Math.max(10, Math.ceil(start / 10) * 10);
  const step = (W - L) / cols.length;
  const bw = Math.min(44, step * 0.62);
  const narrow = step < 74;
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const x = (i: number) => L + step * (i + 0.5);
  const ticks = [0, Math.round(max / 2), max];
  const [hover, setHover] = useState<number | null>(null);
  /** Hover text with percentages: a loss as a share of those who reached the step before it, and of everyone registered. */
  const tip = (c: (typeof cols)[number]) => c.kind === 'total'
    ? `${c.label}: ${int(c.n)} (${pct(start ? c.n / start : 0, 1)} of registered)`
    : `${STOPPED[c.k] ?? 'Stopped'}: ${int(c.n)} · ${pct(c.hi ? c.n / c.hi : 0, 1)} of the ${int(c.hi)} who reached this step · ${pct(start ? c.n / start : 0, 1)} of registered`;

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} role="img" aria-label={`${end} of ${start} hold tokens now; ${start - end} stopped along the way.`} className="block">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-ink-3 text-[11px]">{int(v)}</text>
          </g>
        ))}
        {cols.map((c, i) => {
          const fill = c.kind === 'total' ? 'rgb(var(--accent))' : 'rgb(var(--crit))';
          const lvl = c.kind === 'total' ? c.hi : c.lo;
          const clickable = c.n > 0 && c.k >= 0 && c.k < stages.length - 1;
          const name = tip(c);
          return (
            <g key={c.label}>
              {i < cols.length - 1 && <line x1={x(i) + bw / 2} x2={x(i + 1) - bw / 2} y1={y(lvl)} y2={y(lvl)} stroke="rgb(var(--ink-3))" strokeDasharray="2 3" />}
              <g role={clickable ? 'button' : undefined} tabIndex={clickable ? 0 : undefined} aria-label={clickable ? `${name}. List investors.` : name}
                className={clickable ? 'cursor-pointer outline-none [&:focus-visible>rect]:stroke-[rgb(var(--ink))] [&:focus-visible>rect]:stroke-2' : undefined}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                onClick={clickable ? () => onStop(c.k) : undefined}
                onKeyDown={clickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onStop(c.k); } } : undefined}>
                <rect x={x(i) - bw / 2} y={y(c.hi)} width={bw} height={Math.max(2, y(c.lo) - y(c.hi))} rx={3} fill={fill} opacity={c.kind === 'loss' ? 0.45 : 1} />
                <rect x={x(i) - step / 2} y={T} width={step} height={H - T - B} fill="transparent" />
              </g>
              <text x={x(i)} y={y(c.hi) - 6} textAnchor="middle" className={`text-[12px] font-semibold ${c.kind === 'total' ? 'fill-ink' : c.n === 0 ? 'fill-ink-3' : 'fill-crit'}`}>
                {c.kind === 'total' ? int(c.n) : c.n ? `−${int(c.n)}` : '0'}
              </text>
              <text x={narrow && i === 0 ? x(i) - bw / 2 : narrow && i === cols.length - 1 ? x(i) + bw / 2 : x(i)} y={H - B + 16 + (narrow && i % 2 ? 14 : 0)} textAnchor={narrow && i === 0 ? 'start' : narrow && i === cols.length - 1 ? 'end' : 'middle'} className={`fill-ink-3 ${narrow ? 'text-[10.5px]' : 'text-[11.5px]'}`}>{c.label}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div role="tooltip" data-testid="funnel-tip" className="pointer-events-none absolute z-20 w-[230px] rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] leading-snug shadow-lift"
          style={{ left: x(hover) + bw / 2 + 238 <= W ? x(hover) + bw / 2 + 8 : Math.max(0, x(hover) - bw / 2 - 238), top: Math.max(0, Math.min(H - 110, y(cols[hover].hi))) }}>
          {tip(cols[hover]).split(' · ').map((t, j) => <span key={j} className={`block ${j === 0 ? 'font-semibold' : 'text-ink-2'}`}>{t}</span>)}
          {cols[hover].k >= 0 && cols[hover].k < stages.length - 1 && cols[hover].n > 0 && <span className="mt-1 block text-[11px] text-ink-3">Click to list them</span>}
        </div>
      )}
    </div>
  );
}

export const stoppedLabel = (k: number) => STOPPED[k] ?? 'Stopped';
