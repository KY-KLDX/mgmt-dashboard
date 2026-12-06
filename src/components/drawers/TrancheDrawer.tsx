import { CheckCircle2, Circle } from 'lucide-react';
import { AS_OF, daysFromAsOf } from '../../data/asOf';
import { INVESTORS, SUBSCRIPTIONS } from '../../data/investors';
import { date, pct, relDays, relative, rm } from '../../lib/format';
import { paymentSchedule } from '../../lib/selectors/fees';
import { holdersByClass } from '../../lib/selectors/operations';
import { investorLabel } from '../../lib/identity';
import { issuerShort, trancheById, trancheStats } from '../../lib/selectors/finance';
import { useApp } from '../../state/AppState';
import { StatusBadge, toneFor } from '../ui/Badge';
import { DataTable } from '../ui/DataTable';
import { Drawer, DrawerSection, NeedsLine } from '../ui/Drawer';
import { Field, InfoTip, Progress } from '../ui/Primitives';

export function TrancheDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { thresholds, openDrawer } = useApp();
  const t = trancheById(id);
  if (!t) return null;
  const s = trancheStats(t, thresholds);
  const holders = SUBSCRIPTIONS.filter((x) => x.trancheId === t.id && (x.status === 'Allocated' || x.status === 'Pending')).sort((a, b) => b.amount - a.amount);
  const base = s.indicative ? s.pending : s.successful;
  const top3 = holders.slice(0, 3).reduce((a, x) => a + x.amount, 0);
  const byClass = holdersByClass(t.id);
  const payments = paymentSchedule(s);
  const openException = t.exceptions.find((e) => !e.resolved);
  const steps = [
    { label: 'Opens', d: t.openDate },
    { label: 'Closes and allocates', d: t.closeDate },
    { label: 'Issuance', d: t.issueDate },
    { label: 'Matures', d: t.maturityDate },
  ];
  const invById = new Map(INVESTORS.map((i) => [i.id, i]));
  const riskTone = s.risk === 'Critical' ? 'crit' : 'warn';

  return (
    <Drawer open onClose={onClose} title={t.name} eyebrow={t.id}
      headerExtra={<><StatusBadge status={t.stage} />{(s.risk === 'Critical' || s.risk === 'Attention') && <StatusBadge status={s.risk} tone={toneFor(s.risk === 'Attention' ? 'attention' : s.risk)} />}</>}>
      {(s.riskReason || openException) && <NeedsLine label="Issue" text={s.riskReason ?? openException!.text} tone={riskTone} />}

      <DrawerSection title="Key facts">
        <div className="mb-1 flex items-baseline justify-between gap-3">
          <span className="num font-display text-[24px] font-semibold">{rm(base)}</span>
          <span className="num text-[13px] text-ink-2">{pct(s.fulfilment, 0)} of {rm(t.target)}{s.indicative && ' (pending)'}</span>
        </div>
        <Progress value={s.fulfilment} tone={s.risk === 'Critical' ? 'crit' : s.risk === 'Attention' ? 'warn' : 'accent'} label="Fulfilment" />
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
          <Field label="Product">{t.instrument}</Field>
          <Field label="Issuer"><button className="text-left font-medium text-accent-ink hover:underline" onClick={() => openDrawer({ kind: 'issuer', id: t.issuerId })}>{issuerShort(t.issuerId)}</button></Field>
          <Field label={s.daysToClose >= 0 ? 'Closes' : 'Closed'}><span className="num">{date(t.closeDate)}</span></Field>
          <Field label="Fee rate"><span className="num">{pct(t.feeRate, 2)}</span></Field>
          <Field label={<span className="inline-flex items-center gap-1">Revenue <InfoTip text={s.indicative ? 'Not recognised until requests are allocated at close.' : 'Successful amount × fee rate. Rejected and cancelled requests excluded. No tranche-level profit is calculated.'} /></span>}>
            <span className="num font-semibold">{rm(s.revenue)}</span>
            <span className="num block text-[11.5px] text-ink-3">{rm(s.successful)} × {pct(t.feeRate, 2)}</span>
          </Field>
        </dl>
      </DrawerSection>

      <DrawerSection folded title="Timeline">
        <ol className="space-y-2.5">
          {steps.map((st) => {
            const done = st.d <= AS_OF && !(st.label === 'Issuance' && t.stage === 'Closed');
            return (
              <li key={st.label} className="flex items-center gap-3 text-[13px]">
                {done ? <CheckCircle2 size={16} className="text-good" aria-hidden /> : <Circle size={16} className="text-ink-3" aria-hidden />}
                <span className="flex-1">{st.label}</span>
                <span className="num text-ink-2">{date(st.d)}</span>
                <span className="num w-24 text-right text-[12px] text-ink-3">{done ? 'Done' : relDays(daysFromAsOf(st.d), 'ago')}</span>
              </li>
            );
          })}
        </ol>
      </DrawerSection>

      {!s.indicative && s.successful > 0 && (
        <DrawerSection title="Who holds it">
          <ul className="space-y-2">
            {byClass.map((c) => (
              <li key={c.cls} className="grid grid-cols-[110px_1fr_auto] items-center gap-3 text-[13px]">
                <span>{c.cls}</span>
                <Progress value={s.successful ? c.amount / s.successful : 0} label={`${c.cls} share`} />
                <span className="num whitespace-nowrap text-right text-ink-2"><span className="font-medium text-ink">{rm(c.amount)}</span> · {c.investors} inv · {pct(s.successful ? c.amount / s.successful : 0, 0)}</span>
              </li>
            ))}
          </ul>
        </DrawerSection>
      )}

      {holders.length > 0 && (
        <DrawerSection folded title={`Investors (${holders.length}) · top 3 hold ${pct(base ? top3 / base : 0, 0)}`}>
          <DataTable caption="Investors in tranche" dense maxHeight="260px" rows={holders} rowKey={(r) => r.id}
            onRowClick={(r) => openDrawer({ kind: 'investor', id: r.investorId })}
            columns={[
              { key: 'inv', header: 'Investor', render: (r) => investorLabel(invById.get(r.investorId)!), sort: (r) => investorLabel(invById.get(r.investorId)!) },
              { key: 'amt', header: 'Amount', align: 'right', render: (r) => rm(r.amount), sort: (r) => r.amount },
              { key: 'share', header: 'Share', align: 'right', render: (r) => pct(base ? r.amount / base : 0), sort: (r) => r.amount },
            ]} initialSort={{ key: 'amt', dir: 'desc' }} />
        </DrawerSection>
      )}

      {payments.length > 0 && (
        <DrawerSection title={`Profit payments (${payments.filter((p) => p.due < AS_OF).length} of ${payments.length} paid)`}>
          <ol className="relative space-y-2.5 border-l border-line pl-4">
            {payments.map((p) => {
              const paid = p.due < AS_OF;
              const d = daysFromAsOf(p.due);
              return (
                <li key={p.key} className="relative flex items-center gap-3 text-[13px]">
                  <span className={`absolute -left-[21px] h-2.5 w-2.5 rounded-full ${paid ? 'bg-accent' : 'border-2 border-line bg-surface'}`} aria-hidden />
                  <span className="flex-1">{p.type === 'Profit payment' ? 'Profit' : 'Principal + final profit'}</span>
                  <span className="num font-medium">{rm(p.amount)}</span>
                  <span className="num w-24 text-right text-ink-2">{date(p.due)}</span>
                  <span className={`num w-24 text-right text-[12px] ${paid ? 'text-good' : d <= 10 ? 'font-semibold text-warn' : 'text-ink-3'}`}>{paid ? 'Paid' : relative(d)}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[11.5px] text-ink-3">Half-yearly from the issue date (assumption to confirm with Finance). Recording payments is on the Finance page.</p>
        </DrawerSection>
      )}
    </Drawer>
  );
}
