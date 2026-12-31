// Downloads laid out exactly like the two database exports the product owner supplied (Tableau: Individual
// Investors, User Account Balances). Rows are the dashboard's synthetic data; contact fields are generated fakes
// (src/data/syntheticContact.ts). Dates use the export's own month-first format.
import { CSV_PEOPLE, type CsvPerson } from '../../data/csvPeople';
import { INVESTORS } from '../../data/investors';
import { syntheticContact } from '../../data/syntheticContact';
import type { ExportTable } from '../export';

export const INDIVIDUAL_INVESTOR_COLUMNS = ['ID', 'Personal Title', 'Full Name', 'Email', 'Phone Country', 'Phone', 'Date Of Birth', 'Age', 'Age Group',
  'Identification No.', 'Gender', 'Nationality', 'Country of Residence', 'Residential Address', 'Postcode', 'City', 'State', 'Address', 'Occupation',
  'Industry', 'Investor Type', 'Estimated Net Worth', 'Token Amount', 'Source Of Income', 'Investment Holding Strategy', 'Date Account Created',
  'Date Submitted', 'Last Login', 'Kyc Status', 'Date AML Approved', 'Aml Status', 'Final Risk Rating', 'Account active - or not',
  'Referral Supplier Id', 'Declaration Tax Resident', 'Token Balance', 'Inital Token Amount'] as const;

export const USER_BALANCE_COLUMNS = ['Account ID', 'Account Name', 'Email', 'Phone Country', 'Phone', 'Account Type', 'Investor Type', 'Gender',
  'Inital Token Amount', 'Token Value', 'Available Balance 1', 'Referral Supplier Id'] as const;

/** "2026-03-04" → "03/04/2026 10:30:00 AM", the export's month-first format (time is fixed). */
export const exportDate = (iso: string | null | undefined) => (iso ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)} 10:30:00 AM` : '');

const invById = new Map(INVESTORS.map((i) => [i.id, i]));

/** One investor's row in the Individual Investors layout, keyed by column name. */
export function individualInvestorRecord(p: CsvPerson): Record<(typeof INDIVIDUAL_INVESTOR_COLUMNS)[number], string | number> {
  const c = syntheticContact(p);
  const inv = invById.get(p.id);
  return {
    ID: p.id, 'Personal Title': c.title, 'Full Name': p.name, Email: c.email, 'Phone Country': c.phoneCountry, Phone: c.phone,
    'Date Of Birth': exportDate(c.dateOfBirth), Age: c.age ?? '', 'Age Group': p.profile.ageGroup, 'Identification No.': c.ic,
    Gender: p.profile.gender, Nationality: p.profile.nationality, 'Country of Residence': p.profile.residence,
    'Residential Address': c.residentialAddress, Postcode: c.postcode, City: c.city, State: p.profile.state, Address: c.address,
    Occupation: p.profile.occupation, Industry: p.profile.industry, 'Investor Type': p.investorType ?? '', 'Estimated Net Worth': p.profile.netWorth,
    // The import keeps "total ever subscribed" (the larger of Token Amount, Inital Token Amount and Token Value), not Token Amount itself.
    'Token Amount': p.total, 'Source Of Income': p.profile.income, 'Investment Holding Strategy': p.profile.strategy,
    'Date Account Created': exportDate(p.created), 'Date Submitted': exportDate(inv?.onboardingStartedOn ?? null), 'Last Login': exportDate(p.lastLogin),
    'Kyc Status': p.kycStatus, 'Date AML Approved': exportDate(p.amlDone), 'Aml Status': p.amlStatus, 'Final Risk Rating': p.risk ?? '',
    'Account active - or not': p.accountActive, 'Referral Supplier Id': p.referredBy ?? '', 'Declaration Tax Resident': c.taxResident,
    // Token Balance is not imported (mostly 0 in the export, a few negative).
    'Token Balance': 0, 'Inital Token Amount': p.initialAmount,
  };
}

export function individualInvestorsSheet(people: CsvPerson[] = CSV_PEOPLE): ExportTable {
  return {
    name: 'kldx-individual-investors', title: 'Individual Investors (synthetic)', header: [...INDIVIDUAL_INVESTOR_COLUMNS],
    rows: people.map((p) => { const r = individualInvestorRecord(p); return INDIVIDUAL_INVESTOR_COLUMNS.map((k) => r[k]); }),
  };
}

/** Accounts that appear in User Account Balances: anyone with money subscribed, tokens held or a wallet balance. */
export const balanceAccounts = () => CSV_PEOPLE.filter((p) => p.total > 0 || p.initialAmount > 0 || p.value > 0 || p.wallet !== 0);

export function userBalancesSheet(): ExportTable {
  return {
    name: 'kldx-user-account-balances', title: 'User Account Balances (synthetic)', header: [...USER_BALANCE_COLUMNS],
    rows: balanceAccounts().map((p) => {
      const c = syntheticContact(p);
      return [p.id, p.name, c.email, c.phoneCountry, c.phone, 'Individual', p.investorType ?? '', p.profile.gender, p.initialAmount, p.value, p.wallet, p.referredBy ?? ''];
    }),
  };
}
