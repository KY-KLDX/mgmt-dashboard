import { AS_OF, addDays } from './asOf';
import { CSV_LISTS, CSV_ROWS } from './csvInvestors';
import type { InvestorClass } from './types';

/*
 * The investor base as exported from the KLDX database via Tableau (synthetic data, modelled closely on the real
 * book). Statuses, money and profile fields come straight from the CSV. Onboarding dates are tidied so the
 * timeline runs forward (the export has AML approvals dated before the account was created): a step never comes
 * before the one it depends on. Small gaps are derived from the ID, without the PRNG, so they never move.
 */

export interface CsvProfile {
  ageGroup: string;
  gender: string;
  state: string;
  nationality: string;
  residence: string;
  netWorth: string;
  income: string;
  strategy: string;
  occupation: string;
  industry: string;
}

export interface CsvPerson {
  id: string;
  name: string;
  created: string;
  kycStatus: 'NEW' | 'PENDING' | 'REJECTED' | 'APPROVED';
  amlStatus: 'NEW' | 'REJECTED' | 'APPROVED';
  /** Final risk rating set by compliance, or null when not rated yet. */
  risk: 'Low' | 'Medium' | 'High' | null;
  accountActive: 'ACTIVE' | 'INACTIVE' | 'NEW';
  /** Investor type declared by the investor; null when not declared. */
  investorType: InvestorClass | null;
  profile: CsvProfile;
  referredBy: string | null;
  lastLogin: string | null;
  /** Money (RM). total = everything ever subscribed; value = tokens held now; wallet = available cash. */
  initialAmount: number;
  total: number;
  value: number;
  wallet: number;
  kycDone: string | null;
  amlDone: string | null;
  approved: string | null;
}

const L = CSV_LISTS as unknown as Record<string, string[]>;
const pick = (k: string, i: number) => L[k][i] ?? '';
const gap = (id: string, salt: number, max: number) => {
  let h = salt;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 1 + (h % max);
};
const cap = (d: string) => (d > AS_OF ? AS_OF : d);
const later = (a: string, b: string) => (a > b ? a : b);

export const CSV_PEOPLE: CsvPerson[] = CSV_ROWS.map((r) => {
  const [id, name, created0, submitted, amlDate, lastLogin, referredBy, initialAmount, total, value, wallet,
    investorType, ageGroup, gender, state, nationality, residence, netWorth, income, strategy, occupation, industry, kyc, aml, risk, account] = r;
  const created = cap(created0 ?? AS_OF);
  const kycStatus = pick('kyc', kyc) as CsvPerson['kycStatus'];
  const amlStatus = pick('aml', aml) as CsvPerson['amlStatus'];
  const accountActive = pick('account', account) as CsvPerson['accountActive'];
  const kycDone = kycStatus === 'APPROVED' ? cap(later(submitted ?? '', addDays(created, gap(id, 3, 6)))) : null;
  const amlDone = kycDone && amlStatus === 'APPROVED' ? cap(later(amlDate ?? '', addDays(kycDone, gap(id, 5, 8)))) : null;
  const approved = amlDone && accountActive === 'ACTIVE' ? cap(addDays(amlDone, gap(id, 7, 3) - 1)) : null;
  const type = pick('investorType', investorType);
  return {
    id, name, created, kycStatus, amlStatus,
    risk: (pick('risk', risk) || null) as CsvPerson['risk'],
    accountActive,
    investorType: type === 'Retail' || type === 'Sophisticated' || type === 'Angel' ? type : null,
    profile: {
      ageGroup: pick('ageGroup', ageGroup), gender: pick('gender', gender), state: pick('state', state),
      nationality: pick('nationality', nationality), residence: pick('residence', residence), netWorth: pick('netWorth', netWorth),
      income: pick('income', income), strategy: pick('strategy', strategy), occupation: pick('occupation', occupation), industry: pick('industry', industry),
    },
    referredBy, lastLogin: lastLogin ? cap(lastLogin) : null,
    initialAmount, total, value, wallet, kycDone, amlDone, approved,
  };
});
