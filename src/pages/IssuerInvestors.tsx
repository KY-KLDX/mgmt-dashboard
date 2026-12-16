// Issuers page, investor side: who holds the money, whether live tranches are on pace, and who invests per issuer.
import { Gauge, PieChart, UserRoundSearch, Wallet } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '../components/ui/Badge';
import { Select, Tabs } from '../components/ui/Primitives';
import { Panel } from '../components/ui/Showcase';
import { daysFromAsOf } from '../data/asOf';
import { int, pct, rmCompact } from '../lib/format';
import { issuerShort } from '../lib/selectors/finance';
import { investorLabelById } from '../lib/identity';
import { PROFILE_FIELDS, bands, profileBreakdown, referrals, type ProfileFieldKey, type ProfileScope } from '../lib/selectors/investors';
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
    <Panel icon={Wallet} title="Investor AUM" scope="snapshot" info="Current holdings (allocations plus secondary-market trades) by investor value; bands follow the settings. Concentrated: a band holds at least 50% of value with at most 25% of investors. Click a band to list its investors.">
      <div className="px-6 pb-5">
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          {tile(big.short.replace('≥ ', '') + ' or more', big.amount, big.count)}
          {tile(`Below ${big.short.replace('≥ ', '')}`, rest.amount, rest.count)}
        </div>
        <ul className="mt-4 space-y-2.5">
          {rows.map((b) => (
            <li key={b.key}>
              <button onClick={() => navigate({ page: 'investors', params: { list: `band:${b.key}` } })} title={`List the ${b.count} investors in ${b.label}`}
                className="grid w-full grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-3 rounded-md text-left text-[13px] hover:bg-sunken/60 sm:grid-cols-[118px_minmax(0,1fr)_auto_auto]">
                <span className="text-ink-2">{b.short}</span>
                <span className="h-3 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-accent" style={{ width: `${(b.amount / max) * 100}%` }} /></span>
                <span className="num whitespace-nowrap"><b>{rmCompact(b.amount)}</b> <span className="text-ink-3">· {b.count} inv · {pct(b.share, 0)}</span></span>
                <span className="col-start-2 sm:col-start-auto">{b.concentrated ? <StatusBadge status="Concentrated" tone="warn" /> : <StatusBadge status="Normal" tone="mute" />}</span>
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
    <Panel icon={Gauge} title="Subscription run-rate" scope="snapshot" info="Open tranches: required vs actual daily subscriptions. Raised so far against target (black tick). Needed per day = amount still to raise ÷ days to close. Red when the tranche is at risk on current pace; amber when it is a close call.">
      <p className="-mt-1 px-6 pb-3 text-[12.5px] text-ink-2">Open tranches · required vs actual daily subscriptions</p>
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

/** One square per tranche, filled bottom-up in proportion to each investor class. */
function SplitSquare({ shares, label }: { shares: number[]; label: string }) {
  const total = shares.reduce((a, b) => a + b, 0);
  return (
    <span role="img" aria-label={label} data-testid="who-square" className="flex h-9 w-9 flex-col-reverse overflow-hidden rounded-[5px] bg-sunken ring-1 ring-line">
      {total > 0 && shares.map((n, i) => n > 0 && <span key={i} style={{ height: `${n}%`, background: CLASS_COLOR[i] }} />)}
    </span>
  );
}

const shortTranche = (name: string) => name.replace(/^.*? (Note|Bond|Green Sukuk|Sukuk|Income Fund|Fund|Equity)( \d+)?$/, (_, a: string, b: string | undefined) => `${a}${b ?? ''}`);
const splitText = (s: number[]) => WHO_CLASSES.map((c, i) => `${c} ${s[i]}%`).join(', ');

/** Who invests: a matrix with one row per issuer and one split square per tranche, plus the issuer's combined split. */
export function WhoInvestsPanel() {
  const { openDrawer } = useApp();
  const [mode, setMode] = useState<'amount' | 'investors'>('amount');
  const rows = whoInvests();
  const pick = (x: ClassSplit) => (mode === 'amount' ? x.amount : x.investors);
  return (
    <Panel icon={PieChart} title="Who invests" scope="snapshot" info="Investor class mix of each issuer’s tranches: allocated and pending subscriptions (primary market). Each square is one tranche, filled in proportion to the classes; hover for exact figures. Issuer investor counts are unique people. Counts only, no investor IDs."
      actions={<Tabs label="Measure" value={mode} onChange={setMode} tabs={[{ key: 'amount', label: 'By amount' }, { key: 'investors', label: 'By investors' }]} />}>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-6 pb-3 text-[12.5px] text-ink-2">
        {WHO_CLASSES.map((c, i) => <span key={c} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px]" style={{ background: CLASS_COLOR[i] }} />{c}</span>)}
        <span className="text-ink-3">· one square = one tranche</span>
      </div>
      <div className="mx-6 mb-5 overflow-hidden rounded-xl border border-line">
        <ul className="divide-y divide-line">
          {rows.map((r) => {
            const s = sharesOf(pick(r));
            return (
              <li key={r.issuerId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(160px,240px)_120px_minmax(0,1fr)]">
                <button onClick={() => openDrawer({ kind: 'issuer', id: r.issuerId })} className="min-w-0 text-left">
                  <span className="block truncate text-[13.5px] font-semibold">{issuerShort(r.issuerId)}</span>
                  <span className="num block text-[12px] text-ink-2">{rmCompact(r.totalAmount)} · {r.totalInvestors} investors</span>
                </button>
                <div className="flex gap-2">
                  {r.tranches.map((t) => {
                    const ts = sharesOf(pick(t));
                    const label = `${t.trancheId} ${t.name}: ${splitText(ts)} · ${mode === 'amount' ? rmCompact(t.amount.reduce((a, b) => a + b, 0)) : `${t.investors.reduce((a, b) => a + b, 0)} investors`}`;
                    return (
                      <button key={t.trancheId} onClick={() => openDrawer({ kind: 'tranche', id: t.trancheId })} title={label}
                        className="flex flex-col items-center gap-0.5 rounded-md p-0.5 hover:bg-sunken/60">
                        <SplitSquare shares={ts} label={label} />
                        <span className="num max-w-[56px] truncate text-[10.5px] text-ink-3">{shortTranche(t.name)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="col-span-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] md:col-span-1">
                  {WHO_CLASSES.map((c, i) => (
                    <span key={c} className="num inline-flex items-center gap-1.5 text-ink-2">
                      <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: CLASS_COLOR[i] }} />{c} <b className="text-ink">{s[i]}%</b>
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}

/**
 * Investor profile: who our investors are, from the database fields (counts only). Marketing and commercial use it
 * to see the age, location, wealth and intent of the base. Plus the referral list (by ID and name).
 */
export function InvestorProfilePanel() {
  const { openDrawer } = useApp();
  const [field, setField] = useState<ProfileFieldKey>('ageGroup');
  const [scope, setScope] = useState<ProfileScope>('verified');
  const rows = profileBreakdown(field, scope);
  const total = rows.reduce((a, r) => a + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const refs = referrals();
  return (
    <Panel icon={UserRoundSearch} title="Investor profile" scope="snapshot"
      info="Who our investors are, from the profile fields in the investor database. Counts of investors only. Not provided = the field is blank, mostly accounts that have not started KYC. Long lists show the top 8, then Other."
      actions={<Tabs label="Which investors" value={scope} onChange={setScope} tabs={[{ key: 'verified', label: 'Fully verified' }, { key: 'invested', label: 'Invested' }, { key: 'all', label: 'All registered' }]} />}>
      <div className="grid grid-cols-1 gap-6 px-6 pb-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <Select id="prof-field" label="Breakdown" value={field} onChange={(v) => setField(v as ProfileFieldKey)} options={PROFILE_FIELDS.map((f) => ({ value: f.key, label: f.label }))} />
            <span className="num pb-1.5 text-[12.5px] text-ink-2">{int(total)} investors</span>
          </div>
          <ul className="space-y-2" data-testid="profile-rows">
            {rows.map((r) => (
              <li key={r.label} className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
                <span className={`truncate ${r.label === 'Not provided' || r.label === 'Other' ? 'text-ink-3' : 'text-ink-2'}`} title={r.label}>{r.label}</span>
                <span className="h-3 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-accent" style={{ width: `${(r.count / max) * 100}%`, opacity: r.label === 'Not provided' ? 0.35 : 1 }} /></span>
                <span className="num whitespace-nowrap"><b>{int(r.count)}</b> <span className="text-ink-3">· {pct(total ? r.count / total : 0, 0)}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-2 text-[12.5px] font-semibold text-ink">Referrals <span className="font-normal text-ink-3">· {refs.reduce((a, r) => a + r.referred.length, 0)} referred by {refs.length} investors</span></h3>
          <ul className="space-y-2 text-[12.5px]" data-testid="referrals">
            {refs.slice(0, 8).map((r) => (
              <li key={r.referrer} className="flex items-start justify-between gap-3">
                <button className="min-w-0 truncate text-left font-medium hover:text-accent" onClick={() => openDrawer({ kind: 'investor', id: r.referrer })}>{investorLabelById(r.referrer)}</button>
                <span className="num whitespace-nowrap text-ink-2">{r.referred.length} referred</span>
              </li>
            ))}
          </ul>
          {refs.length > 8 && <p className="mt-2 text-[12px] text-ink-3">and {refs.length - 8} more. Each investor drawer shows who referred them.</p>}
        </div>
      </div>
    </Panel>
  );
}
