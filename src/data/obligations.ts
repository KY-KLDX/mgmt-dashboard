import type { Obligation } from './types';

export const OBLIGATIONS: Obligation[] = [
  {
    id: 'OBL-01', short: 'Arus Marine closing', issuerId: 'ISS-07', trancheId: 'TR-2619', title: 'Arus Marine Note 3 closing — 46% subscribed', type: 'Tranche closing', dueDate: '2027-01-04',
    owner: 'Head of Issuer Origination', supportingDept: 'Investor Operations', status: 'At risk', risk: 'Critical',
    nextAction: 'CEO decision: extend offer period, downsize issuance or close as scheduled.', latestUpdate: '30 Dec: options paper circulated to CEO.', hasDocument: true,
  },
  {
    id: 'OBL-02', short: 'Teratak issuance', issuerId: 'ISS-03', trancheId: 'TR-2616', title: 'Teratak Logistics Note 3 issuance (rescheduled)', type: 'Issuance', dueDate: '2027-01-05',
    owner: 'Head of Legal', supportingDept: 'Finance', status: 'At risk', risk: 'High',
    nextAction: 'Obtain signed CP board resolution from issuer by 3 Jan.', latestUpdate: '29 Dec: issuer counsel confirms signing meeting 1 Jan.', hasDocument: true,
  },
  {
    id: 'OBL-03', short: 'Kilau settlement', issuerId: 'ISS-06', trancheId: 'TR-2617', title: 'Kilau Halal Foods Note 3 issuance and settlement', type: 'Settlement', dueDate: '2027-01-03',
    owner: 'Head of Finance', supportingDept: 'Investor Operations', status: 'In progress', risk: 'Medium',
    nextAction: 'Release allocated funds to issuer on settlement date.', latestUpdate: '28 Dec: settlement instructions verified.', hasDocument: true,
  },
  {
    id: 'OBL-04', short: 'Meranti closing', issuerId: 'ISS-05', trancheId: 'TR-2618', title: 'Meranti Hartanah Note 3 closing and allocation', type: 'Tranche closing', dueDate: '2027-01-07',
    owner: 'Head of Investor Operations', supportingDept: 'Finance', status: 'In progress', risk: 'Low',
    nextAction: 'Run allocation and notify investors of final amounts.', latestUpdate: '20 Dec: fully subscribed.', hasDocument: false,
  },
  {
    id: 'OBL-05', short: 'Selatan Q3 accounts', issuerId: 'ISS-01', trancheId: null, title: 'Selatan Agro Q3 management accounts', type: 'Issuer reporting', dueDate: '2026-12-23',
    owner: 'Head of Compliance', supportingDept: 'Issuer Origination', status: 'Awaiting issuer', risk: 'High',
    nextAction: 'Escalate to issuer CFO; consider formal reminder under note covenant.', latestUpdate: '28 Dec: second reminder sent. No response.', hasDocument: false,
  },
  {
    id: 'OBL-06', short: 'Permata opening', issuerId: 'ISS-08', trancheId: 'TR-2621', title: 'Permata EduTech Note 3 opening', type: 'Tranche opening', dueDate: '2027-01-11',
    owner: 'Head of Investor Operations', supportingDept: 'Legal', status: 'In progress', risk: 'Medium',
    nextAction: 'Finalise offering documents and investor disclosures.', latestUpdate: '27 Dec: final legal review under way.', hasDocument: true,
  },
  {
    id: 'OBL-07', short: 'Cendana repayment', issuerId: 'ISS-04', trancheId: 'TR-2601', title: 'Cendana Healthcare Note 1 principal repayment', type: 'Principal repayment', dueDate: '2027-02-20',
    owner: 'Head of Finance', supportingDept: 'Issuer Origination', status: 'In progress', risk: 'High',
    nextAction: 'Confirm sinking fund reaches 100% by 13 Feb; prepare investor notice.', latestUpdate: '30 Dec: sinking fund at 85%.', hasDocument: true,
  },
  {
    id: 'OBL-08', short: 'Cendana profit payment', issuerId: 'ISS-04', trancheId: 'TR-2601', title: 'Cendana Healthcare Note 1 profit payment', type: 'Profit payment', dueDate: '2027-01-14',
    owner: 'Head of Finance', supportingDept: 'Investor Operations', status: 'Not started', risk: 'Low',
    nextAction: 'Collect profit amount from issuer 3 business days before payment date.', latestUpdate: 'Payment schedule confirmed.', hasDocument: true,
  },
  {
    id: 'OBL-09', short: 'Cendana renewal', issuerId: 'ISS-04', trancheId: null, title: 'Cendana Healthcare facility agreement renewal', type: 'Document renewal', dueDate: '2027-02-07',
    owner: 'Head of Legal', supportingDept: 'Issuer Origination', status: 'In progress', risk: 'Medium',
    nextAction: 'Review issuer counsel draft and return comments.', latestUpdate: '22 Dec: draft received.', hasDocument: true,
  },
  {
    id: 'OBL-10', short: 'Lintas authority report', issuerId: 'ISS-09', trancheId: null, title: 'Lintas Fibre post-issuance report to authority (synthetic)', type: 'Regulatory submission', dueDate: '2026-12-28',
    owner: 'Head of Compliance', supportingDept: 'Finance', status: 'In progress', risk: 'High',
    nextAction: 'Finalise and submit; record reason for late submission.', latestUpdate: '30 Dec: awaiting final sign-off from Finance.', hasDocument: true,
  },
  {
    id: 'OBL-11', short: 'Bayu profit payment', issuerId: 'ISS-02', trancheId: 'TR-2604', title: 'Bayu Lestari Green Sukuk 1 profit payment', type: 'Profit payment', dueDate: '2027-02-22',
    owner: 'Head of Finance', supportingDept: 'Investor Operations', status: 'Not started', risk: 'Low',
    nextAction: 'No action until January collection cycle.', latestUpdate: 'Scheduled.', hasDocument: true,
  },
  {
    id: 'OBL-12', short: 'Arus approval expiry', issuerId: 'ISS-07', trancheId: null, title: 'Arus Marine issuer approval expiry', type: 'Approval expiry', dueDate: '2027-02-08',
    owner: 'Head of Compliance', supportingDept: 'Issuer Origination', status: 'Not started', risk: 'Medium',
    nextAction: 'Decide whether to renew issuer eligibility given Note 3 performance.', latestUpdate: 'Linked to Note 3 outcome.', hasDocument: false,
  },
  {
    id: 'OBL-13', short: 'Kilau brand licence', issuerId: 'ISS-06', trancheId: null, title: 'Kilau Halal Foods brand licence for offer materials', type: 'Brand / trademark deadline', dueDate: '2027-01-23',
    owner: 'Head of Marketing', supportingDept: 'Legal', status: 'Not started', risk: 'Low',
    nextAction: 'Request renewed brand-use consent from issuer.', latestUpdate: 'Current consent valid to 23 Jan.', hasDocument: true,
  },
  {
    id: 'OBL-14', short: 'Permata application', issuerId: 'ISS-08', trancheId: null, title: 'Permata EduTech issuer application — supplementary information', type: 'Application submission', dueDate: '2027-01-18',
    owner: 'Head of Issuer Origination', supportingDept: 'Compliance', status: 'In progress', risk: 'Medium',
    nextAction: 'Submit updated cash-flow projections.', latestUpdate: '26 Dec: projections requested from issuer.', hasDocument: false,
  },
  {
    id: 'OBL-15', short: 'Selatan profit payment', issuerId: 'ISS-01', trancheId: 'TR-2606', title: 'Selatan Agro Income Fund distribution', type: 'Profit payment', dueDate: '2027-02-19',
    owner: 'Head of Finance', supportingDept: 'Investor Operations', status: 'Not started', risk: 'Medium',
    nextAction: 'Monitor given overdue Q3 accounts.', latestUpdate: '8 Dec: payment date confirmed.', hasDocument: true,
  },
  {
    id: 'OBL-16', short: 'Bayu audited accounts', issuerId: 'ISS-02', trancheId: null, title: 'Bayu Lestari Solar annual audited accounts', type: 'Issuer reporting', dueDate: '2026-12-13',
    owner: 'Head of Compliance', supportingDept: 'Finance', status: 'Completed', risk: 'Low',
    nextAction: 'None. Filed.', latestUpdate: '14 Dec: received and reviewed.', hasDocument: true,
  },
];
