import { AlertTriangle, CalendarClock, CircleCheck, Hourglass, Minus, Target } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { Progress, Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { daysFromAsOf } from '../data/asOf';
import { date, pct, relative, rm } from '../lib/format';
import { issuerShort } from '../lib/selectors/finance';
import { LIFECYCLE, trancheLifecycle, type LifecycleItem, type LifecycleRow } from '../lib/selectors/operations';
import { useApp } from '../state/AppState';

type Filter = 'all' | 'Current' | 'Upcoming' | 'Active';
const GROUP_LABEL: Record<LifecycleRow['group'], string> = {
  Current: 'Current · open for subscription', Upcoming: 'Upcoming', Active: 'Active · closed, not yet fully paid out', Redeemed: 'Redeemed',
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
  const [filter, setFilter] = useState<Filter>('all');
  const all = trancheLifecycle(thresholds).filter((r) => r.group !== 'Redeemed');
  const rows = ORDER.flatMap((g) => all.filter((r) => r.group === g && (filter === 'all' || filter === g))
    .sort((a, b) => (g === 'Active' ? b.stats.tranche.closeDate.localeCompare(a.stats.tranche.closeDate) : a.stats.tranche.closeDate.localeCompare(b.stats.tranche.closeDate))));
  const count = (g: LifecycleRow['group']) => all.filter((r) => r.group === g).length;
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
        actions={<Tabs label="Show tranches" value={filter} onChange={setFilter} tabs={[
          { key: 'all', label: 'All' }, { key: 'Current', label: 'Current', count: count('Current') },
          { key: 'Upcoming', label: 'Upcoming', count: count('Upcoming') }, { key: 'Active', label: 'Active', count: count('Active') },
        ]} />}>
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full min-w-[1180px] border-separate border-spacing-0 text-left text-[13px]">
            <caption className="sr-only">Subscription progress and post-close steps by tranche</caption>
            <thead><tr>
              {HEAD.map((h, i) => (
                <th key={h} scope="col" className={`${TH} ${RIGHT.includes(i) ? 'text-right' : ''} ${i === 0 ? 'rounded-l-lg' : ''} ${i === HEAD.length - 1 ? 'rounded-r-lg' : ''}`}>{h}</th>
              ))}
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
                      <td className={TD}><span className="whitespace-nowrap"><span className="block font-semibold">{t.id}</span><span className="block text-[12px] text-ink-3">{t.name}</span></span></td>
                      <td className={`${TD} whitespace-nowrap text-ink-2`}>{t.instrument}</td>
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
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
