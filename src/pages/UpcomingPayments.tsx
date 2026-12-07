import { CalendarClock } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge, type Tone } from '../components/ui/Badge';
import { EmptyState, Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { dateShort, rmCompact } from '../lib/format';
import { trancheById } from '../lib/selectors/finance';
import { upcomingPayments, type UpcomingPayment } from '../lib/selectors/operations';
import { useApp } from '../state/AppState';

const RANGES = [7, 30, 60, 90] as const;
type Range = `${(typeof RANGES)[number]}`;

/** Funding pill: red = overdue or short, amber = not funded and due within 10 days, grey = later, green = funded. */
function funding(p: UpcomingPayment): { text: string; tone: Tone } {
  if (p.status === 'Overdue') return { text: 'Overdue', tone: 'crit' };
  if (p.status === 'Short') return { text: `${rmCompact(p.amount - p.received)} short`, tone: 'crit' };
  if (p.status === 'Funded') return { text: 'Funded', tone: 'good' };
  return { text: 'Not yet', tone: p.days <= 10 ? 'warn' : 'mute' };
}

/** Compact list of profit / principal payments due to investors. Overdue rows always stay on top. */
export function UpcomingPaymentsPanel() {
  const { thresholds, openDrawer } = useApp();
  const [range, setRange] = useState<Range>('30');
  const rows = upcomingPayments(thresholds, Number(range));
  const overdue = rows.filter((r) => r.days < 0);
  const due = rows.filter((r) => r.days >= 0);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <Panel icon={CalendarClock} title="Upcoming payments" scope="snapshot"
      info="Profit and principal the issuer pays through KLDX to investors, not yet paid out. Overdue payments always show. Same figures as Finance. Recorded payments on Finance are kept in the browser only.">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-6 pb-2">
        <Tabs label="Days ahead" value={range} onChange={setRange} tabs={RANGES.map((d) => ({ key: `${d}` as Range, label: `${d} days` }))} dense />
        <span className="num text-[12.5px] text-ink-2" data-testid="payments-summary">
          {overdue.length > 0 && <span className="font-semibold text-crit">{overdue.length} overdue · </span>}
          <b className="text-ink">{due.length}</b> due · <b className="text-ink">{rmCompact(total)}</b>
        </span>
      </div>
      <ul className="mx-3 divide-y divide-line pb-3">
        {[...overdue, ...due].map((p) => {
          const f = funding(p);
          const t = trancheById(p.trancheId);
          return (
            <li key={p.key}>
              <button onClick={() => openDrawer({ kind: 'tranche', id: p.trancheId })}
                className={`block w-full rounded-lg px-3 py-2.5 text-left hover:bg-sunken/70 ${p.days < 0 ? 'bg-crit-soft/60' : ''}`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="num text-[13px] font-semibold">{dateShort(p.due)} <span className={p.days < 0 ? 'font-semibold text-crit' : 'font-normal text-ink-3'}>· {p.days < 0 ? `${-p.days} days overdue` : p.days === 0 ? 'today' : `in ${p.days} days`}</span></span>
                  <span className="num text-[13px] font-semibold">{rmCompact(p.amount)}</span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-[12px] text-ink-3">{p.trancheId} · {t?.name ?? ''} · {p.type}</span>
                  <StatusBadge status={f.text} tone={f.tone} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!rows.length && <div className="px-6 pb-5"><EmptyState title={`Nothing due in the next ${range} days`} body="Try a longer range." /></div>}
    </Panel>
  );
}
