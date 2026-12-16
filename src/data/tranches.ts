import { addDays, addMonths } from './asOf';
import { PLANNED_RAISE } from './subscriptionPlan';
import { SPECS } from './trancheSpecs';
import type { Tranche } from './types';

export const TRANCHE_FILL: Record<string, number> = Object.fromEntries(SPECS.map((s) => [s.id, s.fill]));

/** Upcoming tranches have no subscriptions yet: size them like the average live tranche of the same issuer series. */
const scale = (() => {
  const withMoney = SPECS.filter((s) => PLANNED_RAISE[s.id]);
  const planned = withMoney.reduce((a, s) => a + s.target * s.fill, 0);
  const raised = withMoney.reduce((a, s) => a + PLANNED_RAISE[s.id], 0);
  return raised / planned;
})();

/** Target = what investors actually subscribed / the tranche's planned fill, rounded to RM 50,000. */
const targetOf = (s: (typeof SPECS)[number]) => {
  const raised = PLANNED_RAISE[s.id];
  const t = raised && s.fill ? raised / s.fill : s.target * scale;
  return Math.round(t / 50_000) * 50_000;
};

export const TRANCHES: Tranche[] = SPECS.map((s) => {
  const issueDate = addDays(s.close, s.issueLag ?? 5);
  return {
    id: s.id,
    name: s.name,
    issuerId: s.issuerId,
    instrument: s.product ?? 'Investment note',
    openDate: s.open,
    closeDate: s.close,
    issueDate,
    maturityDate: addMonths(issueDate, s.tenor),
    tenorMonths: s.tenor,
    profitRate: s.profit,
    target: targetOf(s),
    feeRate: s.fee,
    stage: s.stage,
    notes: s.notes ?? [],
    exceptions: s.exceptions ?? [],
  };
});
