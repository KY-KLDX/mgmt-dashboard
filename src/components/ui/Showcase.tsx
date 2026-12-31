import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { AS_OF } from '../../data/asOf';
import { dateShort } from '../../lib/format';
import { useApp } from '../../state/AppState';
import type { ReactNode } from 'react';
import { Sparkline } from '../charts/Sparkline';
import { MoneyValue, type KpiDelta } from './KpiCard';
import { InfoTip } from './Primitives';

/** Icon-tile colour sets for the headline cards. */
export const TILE = {
  blue: { tile: 'bg-info-soft text-info', line: 'rgb(var(--info))' },
  teal: { tile: 'bg-good-soft text-good', line: 'var(--series-2)' },
  violet: { tile: 'bg-violet-soft text-violet', line: 'rgb(var(--violet))' },
  red: { tile: 'bg-crit-soft text-crit', line: 'rgb(var(--crit))' },
  amber: { tile: 'bg-warn-soft text-warn', line: 'rgb(var(--warn))' },
} as const;
export type TileTone = keyof typeof TILE;

/** Small rising bars, the last bar emphasised. */
export function MiniBars({ values, color, width = 72, height = 40 }: { values: number[]; color: string; width?: number; height?: number }) {
  const max = Math.max(...values, 1);
  const gap = 3;
  const w = (width - gap * (values.length - 1)) / values.length;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="shrink-0">
      {values.map((v, i) => {
        const h = Math.max(3, (v / max) * height);
        return <rect key={i} x={i * (w + gap)} y={height - h} width={w} height={h} rx={1.5} fill={color} opacity={0.3 + (0.7 * (i + 1)) / values.length} />;
      })}
    </svg>
  );
}

/** Headline KPI card: tinted icon tile, label, big value, one comparison and a mini trend. */
export function HeroKpi({ icon: Icon, tone, label, value, delta, spark, bars, onClick, info, compact }: {
  icon: LucideIcon; tone: TileTone; label: string; value: string; delta?: KpiDelta; spark?: number[]; bars?: number[]; onClick?: () => void; info: string;
  /** Four-up rows: smaller tile, and the trend line shows only when the card is wide enough not to collide with the text. */
  compact?: boolean;
}) {
  const D = delta?.direction === 'up' ? ArrowUpRight : delta?.direction === 'down' ? ArrowDownRight : ArrowRight;
  const dcls = delta?.good === true ? 'text-good' : delta?.good === false ? 'text-crit' : 'text-ink-3';
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} aria-label={`${label}: ${value}. ${info}`}
      className={`card group relative flex min-w-0 items-center gap-4 px-5 py-5 text-left transition-shadow ${onClick ? 'hover:shadow-lift' : ''}`}>
      {/* What the card means, on hover or keyboard focus (the native title tooltip was too slow to notice). */}
      <span role="tooltip" data-testid="kpi-tip" className="pointer-events-none absolute left-3 right-3 top-full z-30 mt-2 hidden rounded-lg border border-line bg-surface p-3 text-[12.5px] font-normal leading-snug text-ink-2 shadow-lift group-hover:block group-focus-visible:block">{info}</span>
      <span className={`grid shrink-0 place-items-center self-start rounded-2xl ${compact ? 'h-12 w-12' : 'h-14 w-14'} ${TILE[tone].tile}`}><Icon size={compact ? 23 : 26} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block whitespace-nowrap text-[15px] font-semibold text-ink">{label}</span>
        <span className="num mt-1 block whitespace-nowrap font-display text-[30px] font-semibold leading-tight tracking-tight"><MoneyValue v={value} /></span>
        {delta && <span className={`mt-1 flex items-center gap-1 whitespace-nowrap text-[13.5px] font-semibold ${dcls}`}><D size={16} aria-hidden />{delta.text}</span>}
      </span>
      {spark && <span className={`hidden self-end ${compact ? 'min-[1640px]:block' : 'sm:block'}`}><Sparkline values={spark} width={84} height={48} color={TILE[tone].line} /></span>}
      {bars && <span className={`hidden self-end ${compact ? 'min-[1640px]:block' : 'sm:block'}`}><MiniBars values={bars} color={TILE[tone].line} /></span>}
    </Tag>
  );
}

/** Card with a serif title, a leading icon, optional (i) note and header actions. */
export function Panel({ icon: Icon, title, children, iconTile, info, actions, scope }: {
  icon: LucideIcon; title: string; children: ReactNode; iconTile?: TileTone; info?: string; actions?: ReactNode;
  /** 'period' = follows the period selector; 'snapshot' = latest position, not affected by it. */
  scope?: 'period' | 'snapshot';
}) {
  return (
    <section className="card flex h-full min-w-0 flex-col overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-3 px-6 pb-3 pt-5">
        {/* One panel-title style everywhere; tinted tiles are reserved for the KPI cards. */}
        <Icon size={24} className={iconTile === 'red' ? 'text-crit' : 'text-ink'} aria-hidden />
        <h2 className="font-display text-[21px] font-semibold tracking-tight">{title}</h2>
        {scope === 'period' && <PeriodLabel />}
        {(info || scope) && <InfoTip text={[info, scope ? scopeSentence(scope) : ''].filter(Boolean).join(' ')} label={`About ${title}`} wide />}
        {scope === 'snapshot' && <span data-scope="snapshot" className="sr-only">Latest position, as at {dateShort(AS_OF)}.</span>}
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

/** Sentence for a panel's (i): does the period picker change this panel? */
export const scopeSentence = (scope: 'period' | 'snapshot') =>
  scope === 'period' ? 'Follows the period picker at the top.' : `Latest position (${dateShort(AS_OF)}): the period picker does not change this.`;

/**
 * The selected period, in quiet text after a panel title ("December 2026", or "1–15 Dec" for a custom range).
 * Replaces the old pill tags: a date reads as content, and panels without one show the latest position.
 */
export function PeriodLabel() {
  const { period } = useApp();
  const fullMonth = period.start.slice(8) === '01' && period.end.slice(0, 7) === period.start.slice(0, 7) && /^[A-Z][a-z]+ \d{4}$/.test(period.label);
  const same = period.start.slice(0, 7) === period.end.slice(0, 7);
  const text = fullMonth || /^Year to date/.test(period.label) ? period.label : `${same ? Number(period.start.slice(8, 10)) : dateShort(period.start)}–${dateShort(period.end)}`;
  return <span data-scope="period" className="num whitespace-nowrap text-[13px] font-medium text-ink-3">{text}</span>;
}

/** One line under the period picker explaining which panels it changes. */
export function ScopeNote() {
  return (
    <span data-testid="scope-note" className="inline-flex items-center">
      <InfoTip label="What the period changes" text={`Panels with a date beside the title follow this period. The rest show the position on ${dateShort(AS_OF)}.`} />
    </span>
  );
}
