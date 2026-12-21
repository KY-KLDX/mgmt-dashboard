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
import { WHO_CLASSES, nonSophisticatedShare, sharesOf, subscriptionProgress, whoInvests, type ClassSplit } from '../lib/selectors/operations';
import { useApp } from '../state/AppState';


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

/** Sophisticated is the usual case, so it is a pale tint; Retail and Angel carry the colour. Fee palette (validated). */
const DOT_COLOR = ['color-mix(in srgb, var(--fee-1) 28%, rgb(var(--surface)))', 'var(--fee-2)', 'var(--fee-3)'];
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** One block of dots per tranche: one dot per investor, each investor type starting on a fresh line, top-left aligned. */
function DotBlock({ counts, cols }: { counts: number[]; cols: number }) {
  return (
    <span className="flex flex-col gap-[2px]" style={{ width: cols * 8 - 2 }}>
      {counts.map((n, i) => n > 0 && (
        <span key={i} className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${cols}, 6px)` }}>
          {Array.from({ length: n }, (_, k) => <span key={k} data-testid="who-dot" className="h-[6px] w-[6px] rounded-full" style={{ background: DOT_COLOR[i] }} />)}
        </span>
      ))}
    </span>
  );
}

const detailText = (name: string, x: ClassSplit, people: string) => {
  const pp = sharesOf(x.investors), pa = sharesOf(x.amount);
  return `${name}: ${rmCompact(sum(x.amount))} from ${sum(x.investors)} ${people}. ${WHO_CLASSES.map((c, i) => `${c} ${pp[i]}% of ${people}, ${pa[i]}% of money`).join('; ')}`;
};

type WhoSort = 'name' | 'n' | 'rm' | 'non';

/**
 * Who invests: people dots. One row per issuer; one block per tranche (oldest first) with one dot per investor,
 * coloured by investor type, plus the issuer's whole raise (unique people). Counts only, no investor IDs.
 */
export function WhoInvestsPanel() {
  const { openDrawer } = useApp();
  const [sort, setSort] = useState<WhoSort>('name');
  const rows = [...whoInvests()].sort(
    sort === 'n' ? (a, b) => b.tranches.length - a.tranches.length || issuerShort(a.issuerId).localeCompare(issuerShort(b.issuerId))
      : sort === 'rm' ? (a, b) => b.totalAmount - a.totalAmount
        : sort === 'non' ? (a, b) => nonSophisticatedShare(b) - nonSophisticatedShare(a)
          : (a, b) => issuerShort(a.issuerId).localeCompare(issuerShort(b.issuerId)));
  return (
    <Panel icon={PieChart} title="Who invests" scope="snapshot"
      info="One dot per investor, by investor type, for each tranche's allocated and pending subscriptions (primary market). Each type starts on a new line. Sophisticated is pale because it is the usual case. All = the issuer's whole raise, counting each person once. Hover a block for its figures, including the split by money; click to open the tranche. Counts only, no investor IDs."
      actions={<div className="w-44"><Select id="who-sort" label="Sort" hideLabel value={sort} onChange={(v) => setSort(v as WhoSort)}
        options={[{ value: 'name', label: 'Issuer name' }, { value: 'n', label: 'Most tranches' }, { value: 'rm', label: 'Biggest raise' }, { value: 'non', label: 'Most non-sophisticated' }]} /></div>}>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-6 pb-3 text-[12.5px] text-ink-2">
        {WHO_CLASSES.map((c, i) => <span key={c} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full ring-1 ring-line" style={{ background: DOT_COLOR[i] }} />{c}</span>)}
        <span className="text-ink-3">· 1 dot = 1 investor · All = unique people across the issuer’s tranches</span>
      </div>
      <ul className="mx-6 mb-5 xl:columns-2 xl:gap-10">
        {rows.map((r) => (
          <li key={r.issuerId} data-testid="who-row" className="grid break-inside-avoid grid-cols-1 gap-x-5 gap-y-2 border-t border-line py-3 first:border-t-0 md:grid-cols-[minmax(150px,200px)_minmax(0,1fr)] xl:grid-cols-1">
            <button onClick={() => openDrawer({ kind: 'issuer', id: r.issuerId })} className="min-w-0 self-start text-left">
              <span className="block truncate text-[13.5px] font-semibold">{issuerShort(r.issuerId)}</span>
              <span className="num block text-[12px] text-ink-2">{r.tranches.length} tranche{r.tranches.length > 1 ? 's' : ''} · {rmCompact(r.totalAmount)}</span>
            </button>
            <div className="flex flex-wrap items-start gap-3">
              {r.tranches.map((t) => {
                const label = detailText(`${t.trancheId} ${t.name}`, t, 'investors');
                return (
                  <button key={t.trancheId} data-testid="who-tranche" onClick={() => openDrawer({ kind: 'tranche', id: t.trancheId })} title={label} aria-label={label}
                    className="rounded-md p-1 hover:bg-sunken/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                    <DotBlock counts={t.investors} cols={10} />
                  </button>
                );
              })}
              <span className="w-px self-stretch bg-line" aria-hidden />
              <span tabIndex={0} className="flex flex-col items-center gap-0.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent" title={detailText(`${issuerShort(r.issuerId)} whole raise`, r, 'unique investors')} aria-label={detailText(`${issuerShort(r.issuerId)} whole raise`, r, 'unique investors')}>
                <span className="p-1"><DotBlock counts={r.investors} cols={14} /></span>
                <span className="text-[10.5px] text-ink-3">All</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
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
