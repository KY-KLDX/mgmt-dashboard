// Issuers page, investor side: who holds the money, whether live tranches are on pace, and who invests per issuer.
import { Gauge, PieChart, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { daysFromAsOf } from '../data/asOf';
import { int, pct, rmCompact } from '../lib/format';
import { issuerShort } from '../lib/selectors/finance';
import { bands } from '../lib/selectors/investors';
import { WHO_CLASSES, sharesOf, subscriptionProgress, whoInvests, type ClassSplit } from '../lib/selectors/operations';
import { useApp } from '../state/AppState';

const CLASS_COLOR = ['var(--fee-1)', 'var(--fee-2)', 'var(--fee-3)'];

/** Investor AUM: current holdings split at the top value band, then the four bands. Same numbers as Value bands. */
export function InvestorAumPanel() {
  const { bands: cfg, navigate } = useApp();
  const rows = bands(cfg);
  const total = rows.reduce((a, b) => a + b.amount, 0);
  const big = rows[0];
  const rest = { amount: total - big.amount, count: rows.slice(1).reduce((a, b) => a + b.count, 0) };
  const max = Math.max(1, ...rows.map((b) => b.amount));
  const tile = (label: string, amount: number, count: number) => (
    <div className="rounded-xl bg-sunken px-4 py-3">
      <span className="block text-[12px] text-ink-2">{label}</span>
      <span className="num block font-display text-[24px] font-semibold leading-tight">{rmCompact(amount)}</span>
      <span className="num block text-[12px] text-ink-2">{int(count)} investors · {pct(total ? amount / total : 0, 0)} of AUM</span>
    </div>
  );
  return (
    <Panel icon={Wallet} title="Investor AUM" scope="snapshot" info="Current holdings (allocations plus secondary-market trades) by investor value. Same figures as Value bands on Investor Operations; bands follow the settings.">
      <div className="px-6 pb-5">
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          {tile(big.short.replace('≥ ', '') + ' or more', big.amount, big.count)}
          {tile(`Below ${big.short.replace('≥ ', '')}`, rest.amount, rest.count)}
        </div>
        <ul className="mt-4 space-y-2.5">
          {rows.map((b) => (
            <li key={b.key}>
              <button onClick={() => navigate({ page: 'investors', params: { list: `band:${b.key}` } })} title={`List the ${b.count} investors in ${b.label}`}
                className="grid w-full grid-cols-[118px_minmax(0,1fr)_auto] items-center gap-3 rounded-md text-left text-[13px] hover:bg-sunken/60">
                <span className="text-ink-2">{b.short}</span>
                <span className="h-3 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-accent" style={{ width: `${(b.amount / max) * 100}%` }} /></span>
                <span className="num whitespace-nowrap"><b>{rmCompact(b.amount)}</b> <span className="text-ink-3">· {b.count} inv</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

/** Live tranches: raised against target (tick), with the daily amount needed vs the pace so far. */
export function OnPacePanel() {
  const { thresholds, openDrawer } = useApp();
  const live = subscriptionProgress(thresholds).filter((r) => r.section === 'Current');
  return (
    <Panel icon={Gauge} title="Live tranches: on pace?" scope="snapshot" info="Raised so far against target (black tick). Needed per day = amount still to raise ÷ days to close. Red when the tranche is at risk on current pace; amber when it is a close call.">
      <ul className="space-y-4 px-6 pb-5">
        {live.map((r) => {
          const t = r.tranche;
          const days = Math.max(0, daysFromAsOf(t.closeDate));
          const need = r.raised >= t.target || !days ? 0 : (t.target - r.raised) / days;
          const max = Math.max(r.raised, t.target) * 1.05;
          const tone = r.verdict === 'At risk' ? 'font-semibold text-crit' : r.verdict === 'Close call' ? 'font-semibold text-warn' : 'text-ink-2';
          return (
            <li key={t.id}>
              <button onClick={() => openDrawer({ kind: 'tranche', id: t.id })} className="grid w-full grid-cols-1 gap-1.5 rounded-md text-left hover:bg-sunken/50 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-x-4">
                <span className="text-[13px] font-semibold"><span className="num">{t.id}</span> <span className="font-normal text-ink-2">{issuerShort(t.issuerId).split(' ')[0]}</span></span>
                <span className="relative block h-4 rounded bg-sunken" role="img" aria-label={`${rmCompact(r.raised)} raised of ${rmCompact(t.target)} target`}>
                  <span className="absolute inset-y-0 left-0 rounded bg-accent" style={{ width: `${(r.raised / max) * 100}%` }} />
                  <span className="absolute -bottom-1 -top-1 w-0.5 bg-ink" style={{ left: `${(t.target / max) * 100}%` }} />
                </span>
                <span className="num text-[12.5px] sm:col-start-2">
                  <span className="text-ink-2">{rmCompact(r.raised)} of {rmCompact(t.target)}</span>
                  {need > 0
                    ? <span className={tone}> · needs {rmCompact(need)}/day, getting {rmCompact(r.dailyPace ?? 0)}/day · {days} days left</span>
                    : <span className="text-ink-2"> · {r.raised >= t.target ? 'filled' : 'closing'}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** 10×10 squares, one square = 1%, coloured by class. */
function Waffle({ shares, size, label }: { shares: number[]; size: number; label: string }) {
  const cells = shares.flatMap((n, i) => Array<number>(n).fill(i));
  return (
    <div role="img" aria-label={label} className="grid grid-cols-10 gap-[2px]" style={{ width: size, height: size }}>
      {cells.map((c, k) => <span key={k} className="rounded-[1px]" style={{ background: CLASS_COLOR[c] }} />)}
      {!cells.length && <span className="col-span-10 row-span-10 rounded bg-sunken" />}
    </div>
  );
}

const shortTranche = (name: string) => name.replace(/^.*? (Note|Bond|Green Sukuk|Sukuk|Income Fund|Fund|Equity)( \d+)?$/, (_, a: string, b: string | undefined) => `${a}${b ?? ''}`);

/** Who invests: one row per issuer, a small waffle per tranche, and the issuer's combined split. */
export function WhoInvestsPanel() {
  const { openDrawer } = useApp();
  const [mode, setMode] = useState<'amount' | 'investors'>('amount');
  const rows = whoInvests();
  const pick = (x: ClassSplit) => (mode === 'amount' ? x.amount : x.investors);
  return (
    <Panel icon={PieChart} title="Who invests" scope="snapshot" info="Investor class mix of each issuer’s tranches: allocated and pending subscriptions (primary market). One square = 1%. Issuer investor counts are unique people. Counts only, no investor IDs."
      actions={<Tabs label="Measure" value={mode} onChange={setMode} tabs={[{ key: 'amount', label: 'By amount' }, { key: 'investors', label: 'By investors' }]} />}>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-6 pb-3 text-[12.5px] text-ink-2">
        {WHO_CLASSES.map((c, i) => <span key={c} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px]" style={{ background: CLASS_COLOR[i] }} />{c}</span>)}
        <span className="text-ink-3">· 1 square = 1%</span>
      </div>
      <ul className="divide-y divide-line px-6 pb-3">
        {rows.map((r) => {
          const s = sharesOf(pick(r));
          return (
            <li key={r.issuerId} className="grid grid-cols-1 items-center gap-3 py-4 md:grid-cols-[220px_auto_190px] md:justify-start md:gap-x-10">
              <button onClick={() => openDrawer({ kind: 'issuer', id: r.issuerId })} className="text-left">
                <span className="block text-[14px] font-semibold">{issuerShort(r.issuerId)}</span>
                <span className="num block text-[12.5px] text-ink-2">{rmCompact(r.totalAmount)} · {r.totalInvestors} investors</span>
              </button>
              <div className="flex flex-wrap gap-4">
                {r.tranches.map((t) => {
                  const ts = sharesOf(pick(t));
                  return (
                    <button key={t.trancheId} onClick={() => openDrawer({ kind: 'tranche', id: t.trancheId })} className="flex flex-col items-center gap-1 rounded-md p-1 hover:bg-sunken/60"
                      title={`${t.trancheId} ${t.name}: ${WHO_CLASSES.map((c, i) => `${c} ${ts[i]}%`).join(', ')}`}>
                      <Waffle shares={ts} size={80} label={`${t.trancheId}: ${WHO_CLASSES.map((c, i) => `${c} ${ts[i]}%`).join(', ')}`} />
                      <span className="num text-[11.5px] text-ink-2">{shortTranche(t.name)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="space-y-0.5 text-[12.5px]">
                <span className="block text-[11.5px] font-semibold text-ink-3">All tranches</span>
                {WHO_CLASSES.map((c, i) => (
                  <span key={c} className="num flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-ink-2"><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: CLASS_COLOR[i] }} />{c}</span>
                    <b>{s[i]}%</b>
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
