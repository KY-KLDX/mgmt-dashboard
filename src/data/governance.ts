import type { GovItem } from './types';

const BM_NOV = 'Board Meeting · 28 Dec 2026';
const BC_OCT = 'Board Circular · 15 Dec 2026';
const BM_DEC = 'Board Meeting · 25 Jan 2026';

export const BOARD_DATES: Record<string, string> = {
  [BC_OCT]: '2026-12-15',
  [BM_NOV]: '2026-12-28',
  [BM_DEC]: '2027-01-25',
};

const act = (at: string, by: string, text: string) => ({ at, by, text });

export const GOVERNANCE: GovItem[] = [
  {
    id: 'GOV-101', short: 'Q3 Board accounts', title: 'Q3 2026 Management Accounts and Business Update', category: 'Board paper', body: 'Board', actionType: 'For Information',
    owner: 'Head of Finance', supportingDept: 'Finance', targetDate: '2026-12-28', prepDeadline: '2026-12-18', stage: 'Internal Review', skips: [],
    priority: 'High', readiness: 60, latestUpdate: 'Draft P&L commentary prepared; awaiting September close sign-off.', blocker: null,
    nextAction: 'CEO review of business update section by 14 Dec.', documentLink: 'demo://papers/q3-mgmt-accounts-v2', dependencies: [], boardMeeting: BM_NOV, completedOn: null,
    activity: [act('2026-11-30T10:00:00+08:00', 'Head of Finance', 'Draft v1 created.'), act('2026-12-06T16:20:00+08:00', 'Head of Finance', 'Draft v2 with September figures.')],
  },
  {
    id: 'GOV-102', short: 'Payment channel paper', title: 'Payment Channel Resilience: Secondary Gateway Proposal', category: 'Technology or cybersecurity update', body: 'Board', actionType: 'Approval',
    owner: 'Chief Technology Officer', supportingDept: 'Technology', targetDate: '2026-12-28', prepDeadline: '2026-12-14', stage: 'Drafting', skips: [],
    priority: 'High', readiness: 25, latestUpdate: 'Vendor quotes outstanding. Linked to incident INC-2611 and risk CR-01.',
    blocker: 'Two vendor quotes not yet received; cost case cannot be completed.', nextAction: 'Chase vendor quotes; SMT review on 20 Dec.',
    documentLink: null, dependencies: ['Vendor quotes', 'SMT endorsement'], boardMeeting: BM_NOV, completedOn: null,
    activity: [act('2026-11-27T09:30:00+08:00', 'Chief Technology Officer', 'Paper outline agreed with CEO.')],
  },
  {
    id: 'GOV-103', short: 'Risk appetite refresh', title: 'Board Risk Appetite Statement — annual refresh', category: 'Policy and procedure', body: 'Board', actionType: 'Approval',
    owner: 'Head of Risk', supportingDept: 'Risk', targetDate: '2026-12-28', prepDeadline: '2026-12-05', stage: 'Management Review', skips: [],
    priority: 'High', readiness: 70, latestUpdate: 'Management review comments outstanding from two department heads.',
    blocker: 'Awaiting comments from Technology and Investor Operations.', nextAction: 'Collect outstanding comments; finalise for Board pack.',
    documentLink: 'demo://policies/risk-appetite-2026-draft', dependencies: ['Technology comments', 'Investor Operations comments'], boardMeeting: BM_NOV, completedOn: null,
    policy: { version: 'v2.0 → v3.0 (draft)', lastReview: '2025-12-29', nextReview: '2026-12-28', proposedChanges: 'Adds investor concentration limit and technology availability tolerance.', requirementRef: 'Requirement reference: to be confirmed' },
    activity: [act('2026-11-17T11:00:00+08:00', 'Head of Risk', 'Draft circulated for management review.')],
  },
  {
    id: 'GOV-104', short: 'Arus Marine decision', title: 'Arus Marine Note 3: extend, downsize or close', category: 'Issuer matter', body: 'CEO', actionType: 'Decision',
    owner: 'Head of Issuer Origination', supportingDept: 'Issuer Origination', targetDate: '2026-12-09', prepDeadline: '2026-12-07', stage: 'Management Review', skips: ['Ready for Submission', 'Submitted'],
    priority: 'High', readiness: 90, latestUpdate: 'Options paper with issuer preference circulated 7 Dec.', blocker: null,
    nextAction: 'CEO decision required before 12 Dec close.', documentLink: 'demo://papers/arus-note2-options', dependencies: [], boardMeeting: null, completedOn: null, issuerId: 'ISS-07', relatedAlert: 'AL-TR-2619',
    activity: [act('2026-12-07T17:45:00+08:00', 'Head of Issuer Origination', 'Options paper sent to CEO.')],
  },
  {
    id: 'GOV-105', short: 'Backup payment channel', title: 'Activate secondary payment channel during INC-2611', category: 'Risk acceptance', body: 'CEO', actionType: 'Decision',
    owner: 'Chief Technology Officer', supportingDept: 'Finance', targetDate: '2026-12-09', prepDeadline: '2026-12-08', stage: 'Management Review', skips: ['Ready for Submission', 'Submitted'],
    priority: 'High', readiness: 80, latestUpdate: 'Cost impact estimated at RM 6,800 per week in additional fees.', blocker: null,
    nextAction: 'CEO to accept higher fees or accept continued top-up failures.', documentLink: null, dependencies: [], boardMeeting: null, completedOn: null, relatedAlert: 'AL-INC-2611',
    activity: [act('2026-12-07T12:00:00+08:00', 'Chief Technology Officer', 'Decision request raised.')],
  },
  {
    id: 'GOV-106', short: 'AML policy review', title: 'Anti-Money Laundering and CFT Policy review', category: 'Policy and procedure', body: 'Board', actionType: 'Approval',
    owner: 'Head of Compliance', supportingDept: 'Compliance', targetDate: '2026-12-15', prepDeadline: '2026-12-01', stage: 'Internal Review', skips: [],
    priority: 'High', readiness: 45, latestUpdate: 'Preparation deadline missed. Source-of-funds section being redrafted.',
    blocker: 'External counsel comments not received.', nextAction: 'Decide whether to defer to 28 Dec Board meeting.',
    documentLink: 'demo://policies/aml-cft-v4-draft', dependencies: ['External counsel review'], boardMeeting: BC_OCT, completedOn: null,
    policy: { version: 'v3.1', lastReview: '2025-12-13', nextReview: '2026-12-13', proposedChanges: 'Strengthens source-of-funds checks for top-ups above RM 250,000.', requirementRef: 'Requirement reference: to be confirmed' },
    activity: [act('2026-11-16T09:00:00+08:00', 'Head of Compliance', 'Review started.'), act('2026-12-02T15:00:00+08:00', 'Head of Compliance', 'Internal preparation deadline missed.')],
  },
  {
    id: 'GOV-107', short: 'Security policy review', title: 'Information Security Policy annual review', category: 'Policy and procedure', body: 'Senior Management Team', actionType: 'Endorsement',
    owner: 'Head of Information Security', supportingDept: 'Technology', targetDate: '2026-11-30', prepDeadline: '2026-11-23', stage: 'Drafting', skips: [],
    priority: 'Medium', readiness: 35, latestUpdate: 'Overdue. Redraft incorporating mandatory 2FA position.', blocker: null,
    nextAction: 'Submit revised draft to SMT meeting on 20 Dec.', documentLink: null, dependencies: [], boardMeeting: null, completedOn: null,
    policy: { version: 'v2.3', lastReview: '2025-11-25', nextReview: '2026-11-30', proposedChanges: 'Adds mandatory 2FA, contractor offboarding and cloud guardrails.', requirementRef: 'Requirement reference: to be confirmed' },
    activity: [act('2026-11-24T10:00:00+08:00', 'Head of Information Security', 'Scope expanded after INC-2601.')],
  },
  {
    id: 'GOV-108', short: 'Complaints procedure', title: 'Complaints Handling Procedure review', category: 'Policy and procedure', body: 'Senior Management Team', actionType: 'Approval',
    owner: 'Head of Investor Operations', supportingDept: 'Investor Operations', targetDate: '2027-01-10', prepDeadline: '2027-01-03', stage: 'Drafting', skips: [],
    priority: 'Low', readiness: 20, latestUpdate: 'Review scheduled.', blocker: null, nextAction: 'Draft updates.', documentLink: null, dependencies: [], boardMeeting: null, completedOn: null,
    policy: { version: 'v1.4', lastReview: '2026-01-05', nextReview: '2027-01-10', proposedChanges: 'Align turnaround times with new support tooling.', requirementRef: 'Requirement reference: to be confirmed' },
    activity: [],
  },
  {
    id: 'GOV-109', short: 'Continuity plan review', title: 'Business Continuity Plan review', category: 'Policy and procedure', body: 'Board', actionType: 'Approval',
    owner: 'Chief Technology Officer', supportingDept: 'Risk', targetDate: '2027-01-25', prepDeadline: '2027-01-11', stage: 'Drafting', skips: [],
    priority: 'Medium', readiness: 15, latestUpdate: 'Depends on outcome of failed September recovery test.', blocker: 'Recovery re-test not yet scheduled.',
    nextAction: 'Schedule recovery re-test before 5 Jan.', documentLink: null, dependencies: ['Recovery re-test'], boardMeeting: BM_DEC, completedOn: null,
    policy: { version: 'v2.0', lastReview: '2026-01-26', nextReview: '2027-01-25', proposedChanges: 'Update recovery objectives and payment-channel fallback.', requirementRef: 'Requirement reference: to be confirmed' },
    activity: [],
  },
  {
    id: 'GOV-110', short: 'Product application', title: 'Application: new product category approval (synthetic)', category: 'Regulatory application', body: 'External authority', actionType: 'Submission',
    owner: 'Head of Compliance', supportingDept: 'Legal', targetDate: '2026-12-22', prepDeadline: '2026-12-15', stage: 'Internal Review', skips: [],
    priority: 'High', readiness: 55, latestUpdate: 'Draft application 70% complete; Board approval needed before submission.',
    blocker: 'Board approval required before submission.', nextAction: 'Include in 15 Dec Board circular for approval to submit.',
    documentLink: 'demo://applications/product-category', dependencies: ['Board approval', 'Financial projections'], boardMeeting: BC_OCT, completedOn: null,
    application: { applicationType: 'Product approval', authority: 'Regulator (synthetic placeholder)', missingInfo: 'Three-year financial projections; technology risk assessment.', approvalRequired: 'Board' },
    activity: [act('2026-11-25T14:00:00+08:00', 'Head of Compliance', 'Application drafting started.')],
  },
  {
    id: 'GOV-111', short: 'Licence application', title: 'Application: payment services licence variation (synthetic)', category: 'Regulatory application', body: 'External authority', actionType: 'Submission',
    owner: 'Head of Finance', supportingDept: 'Compliance', targetDate: '2026-12-06', prepDeadline: '2026-11-29', stage: 'Ready for Submission', skips: [],
    priority: 'High', readiness: 85, latestUpdate: 'Overdue: CEO signature on cover letter outstanding.', blocker: 'CEO signature outstanding.',
    nextAction: 'CEO to sign cover letter; submit same day.', documentLink: 'demo://applications/psl-variation', dependencies: ['CEO signature'], boardMeeting: null, completedOn: null,
    application: { applicationType: 'Licence variation', authority: 'Authority (synthetic placeholder)', missingInfo: null, approvalRequired: 'Management' },
    activity: [act('2026-11-29T18:00:00+08:00', 'Head of Finance', 'Pack complete; sent for CEO signature.')],
  },
  {
    id: 'GOV-112', short: 'Trademark renewal', title: 'Trademark renewal: platform word mark (synthetic)', category: 'Brand or trademark matter', body: 'External authority', actionType: 'Submission',
    owner: 'Head of Legal', supportingDept: 'Marketing', targetDate: '2027-01-05', prepDeadline: '2026-12-29', stage: 'Drafting', skips: [],
    priority: 'Medium', readiness: 30, latestUpdate: 'Renewal forms prepared by agent.', blocker: null, nextAction: 'Approve agent fee and filing.', documentLink: null, dependencies: [], boardMeeting: null, completedOn: null,
    application: { applicationType: 'Trademark renewal', authority: 'IP office (synthetic placeholder)', missingInfo: 'Proof of use samples.', approvalRequired: 'None' },
    activity: [],
  },
  {
    id: 'GOV-113', short: 'Concentration limit', title: 'Investor concentration limit — management paper', category: 'Management paper', body: 'Senior Management Team', actionType: 'Decision',
    owner: 'Head of Risk', supportingDept: 'Finance', targetDate: '2026-12-20', prepDeadline: '2026-12-15', stage: 'Drafting', skips: ['Ready for Submission', 'Submitted'],
    priority: 'Medium', readiness: 40, latestUpdate: 'Analysis shows top 9 investors hold most current subscriptions.', blocker: null,
    nextAction: 'Propose soft limit and monitoring trigger.', documentLink: null, dependencies: [], boardMeeting: null, completedOn: null,
    activity: [act('2026-12-03T10:00:00+08:00', 'Head of Risk', 'Data extract completed.')],
  },
  {
    id: 'GOV-114', short: 'Audit responses', title: 'Internal audit: IT general controls — management responses', category: 'Audit and compliance action', body: 'Department owner', actionType: 'Update Required',
    owner: 'Chief Technology Officer', supportingDept: 'Risk', targetDate: '2026-11-25', prepDeadline: '2026-11-18', stage: 'Internal Review', skips: [],
    priority: 'High', readiness: 50, latestUpdate: 'Overdue. 2 of 5 high-risk responses submitted.', blocker: 'Owner capacity during incident response.',
    nextAction: 'Submit remaining 3 responses with target dates.', documentLink: 'demo://audit/itgc-2026', dependencies: [], boardMeeting: null, completedOn: null,
    activity: [act('2026-11-25T17:00:00+08:00', 'Head of Risk', 'Deadline passed; escalated to CEO.')],
  },
  {
    id: 'GOV-115', short: '2027 budget', title: '2027 Budget and Business Plan', category: 'Strategic initiative', body: 'Board', actionType: 'Approval',
    owner: 'Head of Finance', supportingDept: 'All departments', targetDate: '2027-01-25', prepDeadline: '2027-01-10', stage: 'Drafting', skips: [],
    priority: 'High', readiness: 30, latestUpdate: 'Department submissions 6 of 9 received.', blocker: null,
    nextAction: 'Remaining department submissions by 15 Dec.', documentLink: null, dependencies: ['Department submissions'], boardMeeting: BM_DEC, completedOn: null,
    activity: [act('2026-11-20T09:00:00+08:00', 'Head of Finance', 'Budget templates issued.')],
  },
  {
    id: 'GOV-116', short: 'Board tech update', title: 'Board Technology & Cyber Risk update (Q3)', category: 'Technology or cybersecurity update', body: 'Board', actionType: 'For Information',
    owner: 'Chief Technology Officer', supportingDept: 'Technology', targetDate: '2026-12-28', prepDeadline: '2026-12-18', stage: 'Drafting', skips: [],
    priority: 'Medium', readiness: 35, latestUpdate: 'Will include INC-2611 and INC-2609.', blocker: null, nextAction: 'Draft by 15 Dec.', documentLink: null,
    dependencies: ['INC-2611 post-incident review'], boardMeeting: BM_NOV, completedOn: null, activity: [],
  },
  {
    id: 'GOV-117', short: 'eKYC contract renewal', title: 'Vendor contract renewal: eKYC provider', category: 'Contract or legal matter', body: 'CEO', actionType: 'Approval',
    owner: 'Head of Legal', supportingDept: 'Investor Operations', targetDate: '2026-12-31', prepDeadline: '2026-12-24', stage: 'Internal Review', skips: ['Ready for Submission', 'Submitted'],
    priority: 'Medium', readiness: 55, latestUpdate: 'Negotiating service credits after backlog (INC-2603).', blocker: null,
    nextAction: 'Agree revised SLA terms.', documentLink: 'demo://contracts/ekyc-renewal', dependencies: [], boardMeeting: null, completedOn: null, activity: [],
  },
  {
    id: 'GOV-118', short: 'Q2 matters arising', title: 'Board minutes: Q2 meeting — matters arising', category: 'Board paper', body: 'Board', actionType: 'Acknowledgement',
    owner: 'Company Secretary', supportingDept: 'Corporate Secretarial', targetDate: '2026-12-15', prepDeadline: '2026-12-08', stage: 'Ready for Submission', skips: [],
    priority: 'Low', readiness: 100, latestUpdate: 'Ready for circulation.', blocker: null, nextAction: 'Circulate with Board circular.',
    documentLink: 'demo://board/q2-matters-arising', dependencies: [], boardMeeting: BC_OCT, completedOn: null, activity: [],
  },
  {
    id: 'GOV-119', short: 'Q4 campaign', title: 'Marketing campaign approval: Q4 investor acquisition', category: 'Management paper', body: 'CEO', actionType: 'Approval',
    owner: 'Head of Marketing', supportingDept: 'Compliance', targetDate: '2026-11-25', prepDeadline: '2026-11-21', stage: 'Approved', skips: ['Ready for Submission', 'Submitted'],
    priority: 'Medium', readiness: 100, latestUpdate: 'Approved by CEO on 23 Nov with compliance conditions.', blocker: null,
    nextAction: 'None.', documentLink: 'demo://papers/q4-campaign', dependencies: [], boardMeeting: null, completedOn: '2026-11-23',
    activity: [act('2026-11-23T11:00:00+08:00', 'CEO', 'Approved with conditions.')],
  },
  {
    id: 'GOV-120', short: 'Outsourcing policy', title: 'Outsourcing Policy review', category: 'Policy and procedure', body: 'Board', actionType: 'Approval',
    owner: 'Head of Risk', supportingDept: 'Legal', targetDate: '2026-11-02', prepDeadline: '2026-10-19', stage: 'Closed', skips: [],
    priority: 'Medium', readiness: 100, latestUpdate: 'Approved by Board 2 Nov. Published.', blocker: null, nextAction: 'None.',
    documentLink: 'demo://policies/outsourcing-v2', dependencies: [], boardMeeting: null, completedOn: '2026-11-02',
    policy: { version: 'v2.0', lastReview: '2026-11-02', nextReview: '2027-11-02', proposedChanges: '—', requirementRef: 'Requirement reference: to be confirmed' },
    activity: [act('2026-11-02T15:00:00+08:00', 'Company Secretary', 'Board approval recorded.')],
  },
  {
    id: 'GOV-121', short: 'Q3 regulatory return', title: 'Quarterly regulatory return Q3 (synthetic)', category: 'Regulatory submission', body: 'External authority', actionType: 'Submission',
    owner: 'Head of Compliance', supportingDept: 'Finance', targetDate: '2026-11-30', prepDeadline: '2026-11-25', stage: 'Closed', skips: [],
    priority: 'High', readiness: 100, latestUpdate: 'Submitted on time 29 Nov.', blocker: null, nextAction: 'None.',
    documentLink: 'demo://submissions/q3-return', dependencies: [], boardMeeting: null, completedOn: '2026-11-29',
    activity: [act('2026-11-29T16:30:00+08:00', 'Head of Compliance', 'Submitted.')],
  },
  {
    id: 'GOV-122', short: 'Onboarding backlog update', title: 'CEO operational update: onboarding backlog actions', category: 'Management paper', body: 'Senior Management Team', actionType: 'For Information',
    owner: 'Head of Investor Operations', supportingDept: 'Investor Operations', targetDate: '2026-12-13', prepDeadline: '2026-12-12', stage: 'Internal Review', skips: ['Ready for Submission', 'Submitted'],
    priority: 'Medium', readiness: 65, latestUpdate: 'Covers CTOS and KYC incomplete cases and vendor backlog.', blocker: null,
    nextAction: 'Present at SMT meeting 13 Dec.', documentLink: null, dependencies: [], boardMeeting: null, completedOn: null, activity: [],
  },
];
