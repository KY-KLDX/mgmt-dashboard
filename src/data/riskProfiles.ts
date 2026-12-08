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

const FACTORS: Record<string, RiskFactor[]> = {
  // High (score 3 or more, or any 2-weight factor plus another)
  'INV-1007': ['Complex ownership', 'Source of funds unclear', 'High-risk jurisdiction'],
  'INV-1023': ['PEP connection', 'Complex ownership'],
  'INV-1013': ['High-risk jurisdiction', 'Source of funds unclear'],
  'INV-1155': ['Complex ownership', 'High-risk jurisdiction'],
  'INV-1127': ['PEP connection', 'Source of funds unclear'],
  // Medium (score 1–2)
  'INV-1001': ['Complex ownership'],
  'INV-1017': ['Complex ownership'],
  'INV-1035': ['Complex ownership'],
  'INV-1049': ['Complex ownership'],
  'INV-1005': ['PEP connection'],
  'INV-1059': ['Source of funds unclear'],
  'INV-1083': ['Source of funds unclear'],
  'INV-1133': ['Source of funds unclear'],
  'INV-1125': ['Source of funds unclear'],
  'INV-1145': ['High-risk jurisdiction'],
  'INV-1011': ['Source of funds unclear'],
  'INV-1067': ['Source of funds unclear'],
};

const CLEARED: Record<string, string> = { 'INV-1023': '2026-11-03' };

export function scoreOf(factors: RiskFactor[]): number {
  return factors.reduce((a, f) => a + WEIGHT[f], 0);
}

export function levelOf(factors: RiskFactor[]): Exclude<RiskLevel3, 'Pending'> {
  const s = scoreOf(factors);
  return s >= 3 ? 'High' : s >= 1 ? 'Medium' : 'Low';
}

/** Investors whose AML screening has not finished, so their risk cannot be rated yet. */
const PENDING = new Set(INVESTORS.filter((i) => i.aml !== 'Completed').map((i) => i.id));
/** KYC not finished: AML screening has not started. */
const UNSCREENED = new Set(INVESTORS.filter((i) => !i.kycCompletedOn).map((i) => i.id));

/*
 * Generated investors (IDs above the hand-made set) get factors from a hash of their ID, so the rating mix
 * looks like a real book: about 2% High, 13% Medium. Most High ratings have already had their enhanced review.
 */
const HAND_MAX = 1175;
const hash = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function bulkFactors(id: string): RiskFactor[] {
  const h = hash(id) % 1000;
  return h < 10 ? ['PEP connection', 'Source of funds unclear'] : h < 20 ? ['High-risk jurisdiction', 'Complex ownership']
    : h < 90 ? ['Source of funds unclear'] : h < 145 ? ['Complex ownership'] : [];
}
const bulkCleared = (id: string): string | null => {
  const h = hash(id);
  if (h % 4 === 0) return null;
  const inv = INVESTORS.find((i) => i.id === id);
  return inv?.amlCompletedOn ? addDays(inv.amlCompletedOn, 5 + (h % 20)) : null;
};

export function riskProfileFor(investorId: string): RiskProfile {
  const bulk = Number(investorId.slice(4)) > HAND_MAX;
  const factors = PENDING.has(investorId) ? [] : bulk ? bulkFactors(investorId) : FACTORS[investorId] ?? [];
  const level: RiskLevel3 = UNSCREENED.has(investorId) ? 'Not screened' : PENDING.has(investorId) ? 'Pending' : levelOf(factors);
  const cleared = CLEARED[investorId] ?? (bulk && level === 'High' ? bulkCleared(investorId) : null);
  return {
    investorId, factors, level,
    review: level !== 'High' ? 'Not required' : cleared ? 'Cleared' : 'Pending review',
    reviewedOn: cleared,
  };
}
