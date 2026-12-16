import { addDays } from './asOf';
import { INVESTORS } from './investors';

/**
 * Synthetic AML/CDD risk rating (watchlist screening) per investor. Illustrative only: the factors, weights and
 * thresholds are prototype assumptions, not KLDX's customer risk methodology, which
 * Compliance would own.
 */
export type RiskFactor = 'PEP connection' | 'High-risk jurisdiction' | 'Source of funds unclear' | 'Complex ownership';
/** Risk rating from watchlist screening. 'Pending' (shown as "Pending review") = compliance has not yet set the rating.
 * 'Not screened' = KYC not finished, so AML screening has not started; these investors are left out of the rating mix. */
export type RiskLevel3 = 'Not screened' | 'Pending' | 'Low' | 'Medium' | 'High';

export interface RiskProfile {
  investorId: string;
  factors: RiskFactor[];
  level: RiskLevel3;
  /** High-risk profiles need an enhanced due-diligence review before they are cleared. */
  review: 'Not required' | 'Pending review' | 'Cleared';
  reviewedOn: string | null;
}

const WEIGHT: Record<RiskFactor, number> = {
  'PEP connection': 2,
  'High-risk jurisdiction': 2,
  'Source of funds unclear': 1,
  'Complex ownership': 1,
};

export function scoreOf(factors: RiskFactor[]): number {
  return factors.reduce((a, f) => a + WEIGHT[f], 0);
}

export function levelOf(factors: RiskFactor[]): Exclude<RiskLevel3, 'Pending' | 'Not screened'> {
  const s = scoreOf(factors);
  return s >= 3 ? 'High' : s >= 1 ? 'Medium' : 'Low';
}

/*
 * The rating itself is the database's Final Risk Rating. The export does not say why, so the contributing factors are
 * illustrative, derived from a hash of the ID so they never move. Most High ratings have had their enhanced review.
 */
const byId = new Map(INVESTORS.map((i) => [i.id, i]));
const hash = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const FACTOR_SETS: Record<'High' | 'Medium', RiskFactor[][]> = {
  High: [['PEP connection', 'Source of funds unclear'], ['High-risk jurisdiction', 'Complex ownership'], ['Complex ownership', 'Source of funds unclear', 'High-risk jurisdiction']],
  Medium: [['Source of funds unclear'], ['Complex ownership']],
};

export function riskProfileFor(investorId: string): RiskProfile {
  const inv = byId.get(investorId);
  const level: RiskLevel3 = !inv?.kycCompletedOn ? 'Not screened' : inv.riskRating ?? 'Pending';
  const h = hash(investorId);
  const factors = level === 'High' || level === 'Medium' ? FACTOR_SETS[level][h % FACTOR_SETS[level].length] : [];
  const cleared = level === 'High' && h % 3 !== 0 && inv?.amlCompletedOn ? addDays(inv.amlCompletedOn, 5 + (h % 20)) : null;
  return {
    investorId, factors, level,
    review: level !== 'High' ? 'Not required' : cleared && cleared <= '2026-12-31' ? 'Cleared' : 'Pending review',
    reviewedOn: cleared && cleared <= '2026-12-31' ? cleared : null,
  };
}
