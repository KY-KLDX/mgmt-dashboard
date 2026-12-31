import { AlertTriangle, ArrowDown, ArrowUp, CalendarClock, CircleCheck, Eye, EyeOff, Hourglass, Layers, Minus, Target } from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useDismiss } from '../components/ui/ExportMenu';
import { Progress, Select } from '../components/ui/Primitives';
import { ProductTag } from '../components/ui/ProductTag';
import { PRODUCTS } from '../data/types';
import { Panel } from '../components/ui/Showcase';
import { daysFromAsOf } from '../data/asOf';
import { date, pct, relative, rm } from '../lib/format';
import { issuerShort, trancheShortName } from '../lib/selectors/finance';
import { LIFECYCLE, trancheLifecycle, type LifecycleItem, type LifecycleRow } from '../lib/selectors/operations';
import { useApp } from '../state/AppState';

type Group = 'Current' | 'Upcoming' | 'Active';
type SortKey = 'close' | 'open' | 'target' | 'raised' | 'id';
type Sort = { key: SortKey; dir: 'asc' | 'desc' } | null;
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'close', label: 'Closes' }, { key: 'open', label: 'Opens' }, { key: 'target', label: 'Target' }, { key: 'raised', label: 'Raised %' }, { key: 'id', label: 'Tranche' },
];
const HIDDEN_KEY = 'kldx.subscriptionProgress.hiddenGroups';
function loadHidden(): Group[] {
  try { const v = JSON.parse(window.localStorage.getItem(HIDDEN_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((g): g is Group => ['Current', 'Upcoming', 'Active'].includes(g)) : []; } catch { return []; }
}
function saveHidden(v: Group[]) { try { window.localStorage.setItem(HIDDEN_KEY, JSON.stringify(v)); } catch { /* storage blocked: keep in memory only */ } }

/** Notion-style show / hide for row groups. */
function GroupsMenu({ groups, hidden, onToggle }: { groups: { g: Group; n: number }[]; hidden: Group[]; onToggle: (g: Group) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const shown = groups.length - hidden.length;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" data-testid="groups-button"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] font-medium text-ink-2 hover:text-ink">
        <Layers size={14} aria-hidden /> Groups <span className="num rounded-full bg-sunken px-1.5 text-[11px] text-ink-3">{shown}/{groups.length}</span>
      </button>
      {open && (
        <div role="menu" aria-label="Show or hide groups" className="absolute right-0 top-full z-30 mt-1 w-60 rounded-xl border border-line bg-surface p-1.5 shadow-lift">
          <div className="px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Shown in table</div>
          {groups.map(({ g, n }) => {
            const off = hidden.includes(g);
            return (
              <button key={g} type="button" role="menuitemcheckbox" aria-checked={!off} onClick={() => onToggle(g)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-sunken">
                <span className={`min-w-0 flex-1 ${off ? 'text-ink-3' : ''}`}>{g}</span>
                <span className="num text-[12px] text-ink-3">{n}</span>
                {off ? <EyeOff size={15} className="text-ink-3" aria-hidden /> : <Eye size={15} className="text-accent" aria-hidden />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
const GROUP_LABEL: Record<LifecycleRow['group'], string> = {
  Current: 'Current · open for subscription', Upcoming: 'Upcoming', Active: 'Active', Redeemed: 'Redeemed',
};
const ORDER: LifecycleRow['group'][] = ['Current', 'Upcoming', 'Active'];

function status(r: LifecycleRow): { label: string; cls: string } {
  const s = r.stats;
  if (r.group === 'Upcoming') return { label: 'Not open', cls: 'bg-mute-soft text-mute' };
  if (r.group === 'Current') {
    if (s.risk === 'Critical' || s.risk === 'Attention') return { label: 'At risk', cls: 'bg-crit-soft text-crit' };
    if (s.tranche.stage === 'Fully Subscribed') return { label: 'Fully subscribed', cls: 'bg-good-soft text-good' };
    return { label: 'On track', cls: 'bg-good-soft text-good' };
  }
  if (r.current?.state === 'blocked') return { label: 'On hold', cls: 'bg-crit-soft text-crit' };
  if (r.current && r.current.step !== 'Profit payments' && r.current.step !== 'Redeemed') return { label: 'Post-close', cls: 'bg-warn-soft text-warn' };
  return { label: 'Paying profit', cls: 'bg-info-soft text-info' };
}

const TH = 'whitespace-nowrap bg-sunken px-3 py-2.5 text-[11.5px] font-semibold text-ink-2';
const TD = 'border-b border-line/70 px-3 py-2.5';

function SectionRow({ label, cols }: { label: string; cols: number }) {
  return (
    <tr aria-hidden>
      <td colSpan={cols} className="pt-2">
        <span className="flex items-center gap-2.5 rounded-lg bg-accent-soft/60 px-3 py-1.5">
          <span className="h-4 w-0.5 rounded bg-accent" />
          <span className="font-display text-[15px] font-semibold italic">{label}</span>
        </span>
      </td>
    </tr>
  );
}

const ICON = {
  done: { Icon: CircleCheck, cls: 'text-good' }, 'in progress': { Icon: Hourglass, cls: 'text-warn' },
  blocked: { Icon: AlertTriangle, cls: 'text-crit' }, 'not started': { Icon: Minus, cls: 'text-ink-3' },
} as const;

/** Six segments, one per post-close step, plus the current step in words. Hover lists every step with its date. */
function LifecycleCell({ r }: { r: LifecycleRow }) {
  if (r.group === 'Upcoming' || r.group === 'Current') return <span className="text-[12.5px] text-ink-3">Starts at close</span>;
  const c = r.current;
  // Scheduled profit payments are routine, not a warning: amber is kept for steps that are actually waiting on someone.
  const routine = c?.step === 'Profit payments';
  const words = !c ? 'Redeemed' : c.step === 'Profit payments' ? `Profit ${c.detail?.split(' paid')[0].replace(' of ', '/')} paid` : `${c.step}${c.state === 'blocked' ? ' · on hold' : c.detail ? ` · ${c.detail}` : ''}`;
  const tip = r.items.map((i: LifecycleItem) => `${i.step}: ${i.state === 'done' ? `done${i.date ? ` ${date(i.date)}` : ''}` : i.state}${i.detail && i.step === 'Profit payments' ? ` (${i.detail.replace(/next (\d{4}-\d{2}-\d{2})/, (_, d) => `next ${date(d)}`)})` : ''}`).join('\n');
  return (
    <span className="flex min-w-[210px] flex-col gap-1" title={`${tip}${r.blocker ? `\n\n${r.blocker}` : ''}`}>
      <span className="flex gap-0.5" aria-hidden>
        {r.items.map((i) => (
          <span key={i.step} className={`h-1.5 flex-1 rounded-full ${i.state === 'done' ? 'bg-accent' : i.state === 'blocked' ? 'bg-crit' : i.state === 'in progress' ? 'bg-accent/40' : 'bg-line'}`} />
        ))}
      </span>
      <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-medium ${!c ? 'text-good' : routine ? 'text-ink-2' : ICON[c.state].cls}`}>
        {(() => { const I = !c ? CircleCheck : routine ? CalendarClock : ICON[c.state].Icon; return <I size={14} aria-hidden />; })()}
        <span className="text-ink">{r.done}/{LIFECYCLE.length}</span> · {words}
      </span>
      <span className="sr-only">{tip}</span>
    </span>
  );
}

/**
 * One table for operations: subscription progress while a tranche is open, then the post-close
 * steps (cap allocation → mint → allocate → notify → profit payments → redeemed).
 * `focus` highlights a tranche opened from the Overview.
 */
export function SubscriptionProgressSection({ focus }: { focus: string }) {
  const { thresholds, openDrawer } = useApp();
  const [hidden, setHidden] = useState<Group[]>(loadHidden);
  const [product, setProduct] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>(null);
  const toggleGroup = (g: Group) => setHidden((h) => { const v = h.includes(g) ? h.filter((x) => x !== g) : [...h, g]; saveHidden(v); return v; });
  const all = trancheLifecycle(thresholds).filter((r) => r.group !== 'Redeemed');
  const needle = q.trim().toLowerCase();
  const matches = all.filter((r) => (product === 'all' || r.stats.tranche.instrument === product)
    && (!needle || `${r.stats.tranche.id} ${r.stats.tranche.name} ${issuerShort(r.stats.tranche.issuerId)}`.toLowerCase().includes(needle)));
  const val = (r: LifecycleRow, k: SortKey): string | number => {
    const t = r.stats.tranche;
    return k === 'close' ? t.closeDate : k === 'open' ? t.openDate : k === 'target' ? t.target : k === 'raised' ? r.stats.fulfilment : t.id;
  };
  const cmp = (a: LifecycleRow, b: LifecycleRow, k: SortKey) => { const x = val(a, k); const y = val(b, k); return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); };
  const rows = ORDER.flatMap((g) => matches.filter((r) => r.group === g && !hidden.includes(g as Group))
    .sort((a, b) => (sort ? (sort.dir === 'asc' ? 1 : -1) * cmp(a, b, sort.key) || cmp(a, b, 'id')
      // Default: soonest close first; closed tranches newest first.
      : g === 'Active' ? -cmp(a, b, 'close') : cmp(a, b, 'close'))));
  const count = (g: LifecycleRow['group']) => matches.filter((r) => r.group === g).length;
  const groups = (ORDER as Group[]).map((g) => ({ g, n: count(g) }));
  const hiddenWithRows = groups.filter((x) => hidden.includes(x.g));
  const SORT_COL: Record<number, SortKey> = { 0: 'id', 3: 'open', 4: 'close', 5: 'target', 8: 'raised' };
  const headerSort = (k: SortKey) => setSort((s0) => (!s0 || s0.key !== k ? { key: k, dir: k === 'target' || k === 'raised' ? 'desc' : 'asc' } : s0.dir === 'asc' ? { key: k, dir: 'desc' } : s0.dir === 'desc' && (k === 'target' || k === 'raised') ? { key: k, dir: 'asc' } : null));
  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => document.getElementById(`sp-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    return () => window.clearTimeout(t);
  }, [focus]);

  const HEAD = ['Tranche', 'Product', 'Issuer', 'Opens', 'Closes', 'Target', 'Raised', 'Subscribers', 'Progress', 'After close', 'Status'];
  const RIGHT = [5, 6, 7];
  return (
    <div id="subscription-progress" className="scroll-mt-40">
      <Panel icon={Target} title="Subscription progress" scope="snapshot"
        info="Every tranche that is open, upcoming or still active (closed but not yet fully paid out or redeemed). After close: cap allocation, mint tokens, allocate tokens, notify investors, profit payments, redemption. Hover a step bar for dates. Select a row for the full tranche record."
        actions={<GroupsMenu groups={groups} hidden={hidden} onToggle={toggleGroup} />}>
        <div className="flex flex-wrap items-end gap-3 px-6 pb-3">
          <label htmlFor="sp-search" className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-ink-3">Search</span>
            <input id="sp-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tranche or issuer"
              className="h-8 w-52 max-w-full rounded-lg border border-line bg-surface px-2.5 text-[12.5px] text-ink placeholder:text-ink-3 focus:border-accent" />
          </label>
          <Select id="sp-product" label="Product" value={product} onChange={setProduct}
            options={[{ value: 'all', label: 'All products' }, ...PRODUCTS.map((p) => ({ value: p, label: p }))]} />
          <Select id="sp-sort" label="Sort by" value={sort ? `${sort.key}:${sort.dir}` : 'default'}
            onChange={(v) => { if (v === 'default') setSort(null); else { const [k, d] = v.split(':'); setSort({ key: k as SortKey, dir: d as 'asc' | 'desc' }); } }}
            options={[{ value: 'default', label: 'Closes (soonest first)' }, ...SORTS.flatMap((o) => [
              { value: `${o.key}:asc`, label: `${o.label} ${o.key === 'target' || o.key === 'raised' ? '(low to high)' : o.key === 'id' ? '(A to Z)' : '(earliest first)'}` },
              { value: `${o.key}:desc`, label: `${o.label} ${o.key === 'target' || o.key === 'raised' ? '(high to low)' : o.key === 'id' ? '(Z to A)' : '(latest first)'}` },
            ])]} />
          {(product !== 'all' || q || sort) && (
            <button type="button" onClick={() => { setProduct('all'); setQ(''); setSort(null); }} className="h-8 text-[12.5px] font-semibold text-accent hover:underline">Reset</button>
          )}
        </div>
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full min-w-[1180px] border-separate border-spacing-0 text-left text-[13px]">
            <caption className="sr-only">Subscription progress and post-close steps by tranche</caption>
            <thead><tr>
              {HEAD.map((h, i) => {
                const k = SORT_COL[i];
                const on = k && sort?.key === k;
                return (
                  <th key={h} scope="col" aria-sort={on ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`${TH} ${RIGHT.includes(i) ? 'text-right' : ''} ${i === 0 ? 'rounded-l-lg' : ''} ${i === HEAD.length - 1 ? 'rounded-r-lg' : ''}`}>
                    {k ? (
                      <button type="button" onClick={() => headerSort(k)} className={`inline-flex items-center gap-1 hover:text-ink ${on ? 'text-ink' : ''}`} title={`Sort by ${h}`}>
                        {h}{on && (sort!.dir === 'asc' ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}
                      </button>
                    ) : h}
                  </th>
                );
              })}
            </tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const s = r.stats;
                const t = s.tranche;
                const st = status(r);
                const open = daysFromAsOf(t.openDate);
                const close = daysFromAsOf(t.closeDate);
                const raised = s.indicative || t.stage === 'Upcoming' ? s.pending : s.successful;
                const focused = focus === t.id;
                return (
                  <Fragment key={t.id}>
                    {(i === 0 || rows[i - 1].group !== r.group) && <SectionRow label={GROUP_LABEL[r.group]} cols={HEAD.length} />}
                    <tr id={`sp-${t.id}`} tabIndex={0} onClick={() => openDrawer({ kind: 'tranche', id: t.id })}
                      onKeyDown={(e) => { if (e.key === 'Enter') openDrawer({ kind: 'tranche', id: t.id }); }}
                      className={`cursor-pointer hover:bg-sunken/70 focus-visible:outline-none ${focused ? 'bg-accent-soft ring-2 ring-inset ring-accent/40' : ''}`}>
                      <td className={TD}><span className="whitespace-nowrap"><span className="block font-semibold">{t.id}</span><span className="block text-[12px] text-ink-3" title={t.name}>{trancheShortName(t)}</span></span></td>
                      <td className={TD}><ProductTag product={t.instrument} /></td>
                      <td className={`${TD} whitespace-nowrap text-ink-2`}>{issuerShort(t.issuerId)}</td>
                      <td className={`${TD} num whitespace-nowrap`} title={date(t.openDate)}>{open > 0 ? relative(open) : <span className="text-ink-3">{relative(open)}</span>}</td>
                      <td className={`${TD} num whitespace-nowrap ${close >= 0 && close <= 7 && r.group === 'Current' ? 'font-semibold text-warn' : close < 0 ? 'text-ink-3' : ''}`} title={date(t.closeDate)}>{relative(close)}</td>
                      <td className={`${TD} num whitespace-nowrap text-right`}>{rm(t.target)}</td>
                      <td className={`${TD} num whitespace-nowrap text-right font-semibold`}>{rm(raised)}</td>
                      <td className={`${TD} num text-right`}>{s.subscribers}</td>
                      <td className={TD}><span className="flex min-w-[120px] items-center gap-2"><span className="num w-10 font-semibold">{pct(s.fulfilment, 0)}</span><span className="flex-1"><Progress value={s.fulfilment} tone={r.group === 'Current' && (s.risk === 'Critical' || s.risk === 'Attention') ? 'crit' : 'accent'} /></span></span></td>
                      <td className={TD}><LifecycleCell r={r} /></td>
                      <td className={TD}><span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium ${st.cls}`}><span className="h-2 w-2 rounded-full bg-current" aria-hidden />{st.label}</span></td>
                    </tr>
                  </Fragment>
                );
              })}
              {!rows.length && (
                <tr><td colSpan={HEAD.length} className="px-3 py-8 text-center text-[13px] text-ink-3">No tranches match. Change the filters or show a hidden group.</td></tr>
              )}
            </tbody>
          </table>
          {hiddenWithRows.length > 0 && (
            <p className="flex flex-wrap items-center gap-2 px-3 pt-3 text-[12.5px] text-ink-3" data-testid="hidden-groups">
              <EyeOff size={14} aria-hidden /> Hidden:
              {hiddenWithRows.map(({ g, n }) => (
                <button key={g} type="button" onClick={() => toggleGroup(g)} className="rounded-full border border-line px-2 py-0.5 font-medium text-ink-2 hover:text-ink">{g} · {n} <span className="text-accent">Show</span></button>
              ))}
            </p>
          )}
        </div>
      </Panel>
    </div>
  );
}
