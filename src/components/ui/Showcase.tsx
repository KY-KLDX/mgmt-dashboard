import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Clock, type LucideIcon } from 'lucide-react';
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
    <Tag onClick={onClick} title={info} aria-label={`${label}: ${value}. ${info}`}
      className={`card flex min-w-0 items-center gap-4 px-5 py-5 text-left transition-shadow ${onClick ? 'hover:shadow-lift' : ''}`}>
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
        {info && <InfoTip text={info} label={`About ${title}`} wide />}
        {scope && <ScopeTag scope={scope} />}
        {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

/**
 * Small grey tag next to a panel title saying whether the period selector changes it.
 * Same calendar icon as the selector; a clock for snapshots.
 */
export function ScopeTag({ scope }: { scope: 'period' | 'snapshot' }) {
  const { period } = useApp();
  const Icon = scope === 'period' ? CalendarDays : Clock;
  const same = period.start.slice(0, 7) === period.end.slice(0, 7);
  const text = scope === 'period'
    ? `${same ? Number(period.start.slice(8, 10)) : dateShort(period.start)}–${dateShort(period.end)}`
    : `as at ${dateShort(AS_OF)}`;
  const tip = scope === 'period' ? `Follows the period selector (${period.label}).` : 'Latest position. The period selector does not change this.';
  return (
    <span title={tip} data-scope={scope} className="num inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-[11.5px] font-medium text-ink-3">
      <Icon size={12} aria-hidden />{text}<span className="sr-only">. {tip}</span>
    </span>
  );
}
