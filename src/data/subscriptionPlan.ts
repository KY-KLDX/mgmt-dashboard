import { AS_OF, addDays, addMonths, daysBetween } from './asOf';
import { CSV_PEOPLE, type CsvPerson } from './csvPeople';
import { createRng } from './prng';
import { SPECS, type Spec } from './trancheSpecs';

/*
 * Which tranche each investor's money went into. The CSV export holds each investor's money but not the tranche,
 * so the split is synthetic, with three hard rules:
 *   1. an investor's subscriptions add up to their CSV total (everything ever subscribed);
 *   2. what they hold in issued or closed, unmatured tranches equals their CSV token value (held now);
 *   3. the rest sits in matured tranches (repaid), or, for investors approved too late for any matured tranche,
 *      in tranches that are still open (pending until allocation).
 * Money only goes into a tranche that closed at least two days after the investor was approved. Within each group
 * the split follows each tranche's planned size, so tranche sizes keep their shape; tranche targets are then
 * derived from what was raised (tranches.ts).
 */

export interface PlannedSub { investorId: string; trancheId: string; amount: number; kind: 'held' | 'matured' | 'live' }

const issueOf = (s: Spec) => addDays(s.close, s.issueLag ?? 5);
const maturityOf = (s: Spec) => addMonths(issueOf(s), s.tenor);
const isHeldGroup = (s: Spec) => (s.stage === 'Issued / Settled' || s.stage === 'Closed') && maturityOf(s) > AS_OF;
const isMaturedGroup = (s: Spec) => s.stage === 'Matured';
const isLiveGroup = (s: Spec) => s.stage === 'Open' || s.stage === 'Fully Subscribed';

const rng = createRng(20261231);
const chunks = (amount: number, max: number) => {
  const n = Math.max(1, Math.min(max, amount < 50_000 ? 1 : amount < 500_000 ? 2 : amount < 3_000_000 ? 3 : 4));
  if (n === 1) return [amount];
  const w = Array.from({ length: n }, () => 0.6 + rng.next());
  const tw = w.reduce((a, b) => a + b, 0);
  const parts = w.map((x) => Math.round((amount * x) / tw * 100) / 100);
  parts[n - 1] = Math.round((amount - parts.slice(0, -1).reduce((a, b) => a + b, 0)) * 100) / 100;
  return parts;
};

const planned: PlannedSub[] = [];

/** The planted dormant account (see Account alerts): everything it holds was bought before July 2026. */
export const DORMANT_ID = '84016';

function spread(group: Spec[], need: { p: CsvPerson; amount: number }[], kind: PlannedSub['kind']) {
  const total = need.reduce((a, x) => a + x.amount, 0);
  const weight = group.reduce((a, s) => a + s.target * s.fill, 0);
  const desired = new Map(group.map((s) => [s.id, (s.target * s.fill * total) / weight]));
  const got = new Map(group.map((s) => [s.id, 0]));
  // Most constrained first: investors approved latest have the fewest tranches open to them.
  const order = [...need].sort((a, b) => (b.p.approved! < a.p.approved! ? -1 : 1) || b.amount - a.amount);
  for (const { p, amount } of order) {
    let options = group.filter((s) => daysBetween(p.approved!, s.close) >= 2 && (p.id !== DORMANT_ID || s.close <= '2026-06-30'));
    if (!options.length) options = [group.reduce((a, s) => (s.close > a.close ? s : a))];
    for (const part of chunks(amount, options.length)) {
      const best = options.reduce((a, s) => (desired.get(s.id)! - got.get(s.id)! > desired.get(a.id)! - got.get(a.id)! ? s : a));
      got.set(best.id, got.get(best.id)! + part);
      planned.push({ investorId: p.id, trancheId: best.id, amount: part, kind });
      options = options.length > 1 ? options.filter((s) => s.id !== best.id) : options;
    }
  }
}

const held = SPECS.filter(isHeldGroup), matured = SPECS.filter(isMaturedGroup), live = SPECS.filter(isLiveGroup);
const investors = CSV_PEOPLE.filter((p) => p.total > 0 && p.approved);
const lastMaturedClose = matured.reduce((a, s) => (s.close > a ? s.close : a), '');

spread(held, investors.filter((p) => p.value > 0).map((p) => ({ p, amount: p.value })), 'held');
const rest = investors.map((p) => ({ p, amount: Math.round((p.total - p.value) * 100) / 100 })).filter((x) => x.amount >= 1);
spread(matured, rest.filter((x) => daysBetween(x.p.approved!, lastMaturedClose) >= 2), 'matured');
spread(live, rest.filter((x) => daysBetween(x.p.approved!, lastMaturedClose) < 2), 'live');

export const PLANNED_SUBS: PlannedSub[] = planned;
/** RM raised per tranche (allocated, or pending for live tranches). */
export const PLANNED_RAISE: Record<string, number> = planned.reduce<Record<string, number>>((a, s) => {
  a[s.trancheId] = (a[s.trancheId] ?? 0) + s.amount;
  return a;
}, {});
