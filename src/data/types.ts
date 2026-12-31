export type ISODate = string; // YYYY-MM-DD

export type Role = 'CEO' | 'Management';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Informational';

export type RiskLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export interface Issuer {
  id: string;
  name: string;
  sector: string;
  status: 'Active' | 'Inactive';
  relationshipOwner: string;
  onboardedOn: ISODate;
  summary: string;
  updates: { date: ISODate; text: string; by: string }[];
}

export type TrancheStage =
  | 'Upcoming'
  | 'Open'
  | 'Fully Subscribed'
  | 'Closed'
  | 'Issued / Settled'
  | 'Matured';

export const TRANCHE_STAGES: TrancheStage[] = [
  'Upcoming',
  'Open',
  'Fully Subscribed',
  'Closed',
  'Issued / Settled',
  'Matured',
];

/** Product type. Secondary trading is not a product: it is trading of one of these. */
export type Product = 'Investment note' | 'Bond / sukuk' | 'Equity' | 'Fund';
export const PRODUCTS: Product[] = ['Investment note', 'Bond / sukuk', 'Equity', 'Fund'];

export interface Tranche {
  id: string;
  name: string;
  issuerId: string;
  instrument: Product;
  openDate: ISODate;
  closeDate: ISODate;
  issueDate: ISODate;
  maturityDate: ISODate;
  tenorMonths: number;
  profitRate: number; // indicative investor profit rate p.a.
  target: number;
  /** Applicable KLDX fee rate, stored per tranche. */
  feeRate: number;
  stage: TrancheStage;
  notes: string[];
  exceptions: { date: ISODate; text: string; resolved: boolean }[];
}

export type SubscriptionStatus = 'Allocated' | 'Pending' | 'Rejected' | 'Cancelled';

export interface Subscription {
  id: string;
  investorId: string;
  trancheId: string;
  amount: number;
  requestedOn: ISODate;
  status: SubscriptionStatus;
}

export type StepStatus = 'Completed' | 'Incomplete' | 'Not started';

export type AccountStatus =
  | 'Active'
  | 'Approved'
  | 'Pending approval'
  | 'Onboarding'
  | 'Registered'
  | 'Under review';

export type InvestorClass = 'Retail' | 'Sophisticated' | 'Angel';
export const INVESTOR_CLASSES: InvestorClass[] = ['Retail', 'Sophisticated', 'Angel'];

export interface Investor {
  /** Account ID from the KLDX database, e.g. "79702". */
  id: string;
  /** Full name, shown since 15 Dec 2026 at the product owner's request (synthetic). Contact and identity fields are never imported. */
  name: string;
  /** Initials derived from the name, for compact labels. */
  initials: string;
  type: 'Individual' | 'Corporate';
  /** Investor class used in money splits: the declared type, or Retail when none was declared. */
  classification: InvestorClass;
  /** Investor type as declared in the database; null = not declared. */
  investorType: InvestorClass | null;
  registeredOn: ISODate;
  /** Email address verified (synthetic). The address itself is never stored. */
  emailVerifiedOn: ISODate | null;
  onboardingStartedOn: ISODate | null;
  kycCompletedOn: ISODate | null;
  amlCompletedOn: ISODate | null;
  approvedOn: ISODate | null;
  kyc: StepStatus;
  aml: StepStatus;
  /** Status exactly as in the database export. */
  kycStatus: 'NEW' | 'PENDING' | 'REJECTED' | 'APPROVED';
  amlStatus: 'NEW' | 'REJECTED' | 'APPROVED';
  /** Final risk rating from compliance (database), or null when not rated yet. */
  riskRating: 'Low' | 'Medium' | 'High' | null;
  accountStatus: AccountStatus;
  issues: string[];
  lastActivity: ISODate;
  /** Last login (database). */
  lastLogin: ISODate | null;
  referredBy: string | null;
  profile: InvestorProfile;
}

/** Profile fields from the database, used for aggregate breakdowns. */
export interface InvestorProfile {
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

export type TxnType = 'Top-up' | 'Withdrawal' | 'Maturity return';
export type TxnStatus = 'Successful' | 'Failed' | 'Pending' | 'Completed';

export interface Transaction {
  id: string;
  investorId: string;
  type: TxnType;
  amount: number;
  date: ISODate;
  status: TxnStatus;
  note?: string;
  /** Money in only: 'Investor' = automated top-up by the investor; 'Manual' = deposit credited by the back office. */
  channel?: 'Investor' | 'Manual';
}

/** Profile fields whose change is tracked. Only the field name is shown, never the old or new value. */
export type ProfileChangeType =
  | 'Bank account'
  | 'Purpose of investment'
  | 'Source of wealth'
  | 'Investor type'
  | 'Investor classification'
  | 'Industry / occupation'
  | 'Employer name'
  | 'Employment status'
  | 'Address'
  | 'Title'
  | 'Phone number';

export interface ProfileChange {
  id: string;
  investorId: string;
  type: ProfileChangeType;
  date: ISODate;
  time: string; // HH:MM
  /** Short description. Never contains the old or new value. */
  summary: string;
  status: 'Completed' | 'Pending review';
}

export interface PnlMonth {
  month: string; // YYYY-MM
  personnel: number;
  marketing: number;
  technology: number;
  professional: number;
  premises: number;
  otherOpex: number;
  depreciation: number;
  financeCosts: number;
  budget: {
    revenue: number;
    opex: number;
    ebitda: number;
    netResult: number;
    subscriptions: number;
  };
}

export type ObligationType =
  | 'Tranche opening'
  | 'Tranche closing'
  | 'Issuance'
  | 'Settlement'
  | 'Profit payment'
  | 'Principal repayment'
  | 'Issuer reporting'
  | 'Document renewal'
  | 'Application submission'
  | 'Regulatory submission'
  | 'Approval expiry'
  | 'Brand / trademark deadline';

export type ObligationStatus = 'Not started' | 'In progress' | 'At risk' | 'Completed' | 'Awaiting issuer';

export interface Obligation {
  id: string;
  /** 2–4 word headline used in notifications. */
  short?: string;
  issuerId: string;
  trancheId: string | null;
  title: string;
  type: ObligationType;
  dueDate: ISODate;
  owner: string;
  supportingDept: string;
  status: ObligationStatus;
  risk: RiskLevel;
  nextAction: string;
  latestUpdate: string;
  hasDocument: boolean;
}

export type IncidentCategory =
  | 'Availability'
  | 'Cybersecurity'
  | 'Data'
  | 'Third-party service'
  | 'Application defect'
  | 'Infrastructure'
  | 'Access control'
  | 'Change failure';

export type IncidentStatus = 'Investigating' | 'Contained' | 'Monitoring' | 'Resolved' | 'Closed';

export interface Incident {
  id: string;
  /** 2–4 word headline used in notifications. */
  short?: string;
  title: string;
  category: IncidentCategory;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  service: string;
  businessImpact: string;
  investorImpact: string;
  detectedAt: string; // ISO datetime
  status: IncidentStatus;
  owner: string;
  targetResolution: ISODate;
  regulatoryAssessment: 'Not required' | 'Assessment pending' | 'Assessed — not reportable' | 'Notification prepared';
  decisionRequired: string | null;
  containment: string;
  progress: number;
  systems: string[];
  actions: { text: string; owner: string; due: ISODate; done: boolean }[];
  timeline: { at: string; text: string }[];
  pirStatus: 'Not started' | 'Scheduled' | 'Completed' | 'Not required';
  summary: string;
}

export type Trend = 'Improving' | 'Stable' | 'Worsening';

export interface CyberRisk {
  id: string;
  /** 2–4 word headline used in notifications. */
  short?: string;
  title: string;
  description: string;
  area: string;
  likelihood: 1 | 2 | 3 | 4 | 5;
  impact: 1 | 2 | 3 | 4 | 5;
  controls: string;
  treatment: string;
  owner: string;
  targetDate: ISODate;
  treatmentComplete: boolean;
  residual: RiskLevel;
  trend: Trend;
}

export interface ResilienceMeasure {
  id: string;
  label: string;
  value: string;
  target: string;
  status: 'On track' | 'Attention' | 'Overdue' | 'Failed';
  note: string;
}

export interface ServiceAvailability {
  service: string;
  availability: number; // % for last 30 days
  target: number;
}

export type GovBody = 'CEO' | 'Senior Management Team' | 'Board' | 'Department owner' | 'External authority';

export type GovActionType =
  | 'For Information'
  | 'Review'
  | 'Endorsement'
  | 'Approval'
  | 'Decision'
  | 'Acknowledgement'
  | 'Submission'
  | 'Update Required';

export type GovStage =
  | 'Drafting'
  | 'Internal Review'
  | 'Management Review'
  | 'Ready for Submission'
  | 'Submitted'
  | 'Approved'
  | 'Endorsed'
  | 'Noted'
  | 'Rejected'
  | 'Closed';

export const GOV_WORKFLOW: GovStage[] = [
  'Drafting',
  'Internal Review',
  'Management Review',
  'Ready for Submission',
  'Submitted',
  'Approved',
  'Closed',
];

export const GOV_OUTCOMES: GovStage[] = ['Approved', 'Endorsed', 'Noted', 'Rejected'];

export type GovCategory =
  | 'Policy and procedure'
  | 'Regulatory application'
  | 'Regulatory submission'
  | 'Board paper'
  | 'Management paper'
  | 'Risk acceptance'
  | 'Technology or cybersecurity update'
  | 'Audit and compliance action'
  | 'Brand or trademark matter'
  | 'Contract or legal matter'
  | 'Issuer matter'
  | 'Strategic initiative'
  | 'Access request';

export type Priority = 'High' | 'Medium' | 'Low';

export interface GovActivity {
  at: string; // ISO datetime
  by: string;
  text: string;
}

export interface PolicyMeta {
  version: string;
  lastReview: ISODate;
  nextReview: ISODate;
  proposedChanges: string;
  requirementRef: string;
}

export interface ApplicationMeta {
  applicationType: string;
  authority: string;
  missingInfo: string | null;
  approvalRequired: 'Management' | 'Board' | 'Management and Board' | 'None';
}

export interface GovItem {
  id: string;
  /** 2–4 word headline used in notifications. */
  short?: string;
  title: string;
  category: GovCategory;
  body: GovBody;
  actionType: GovActionType;
  owner: string;
  supportingDept: string;
  targetDate: ISODate; // meeting / submission date
  prepDeadline: ISODate;
  stage: GovStage;
  /** Stages this item will not pass through, e.g. a CEO update that skips Board submission. */
  skips: GovStage[];
  priority: Priority;
  readiness: number;
  latestUpdate: string;
  blocker: string | null;
  nextAction: string;
  documentLink: string | null;
  dependencies: string[];
  boardMeeting: string | null; // label of intended Board meeting / circulation
  completedOn: ISODate | null;
  issuerId?: string;
  /** Alert id this item is the decision for; the governance alert is suppressed when that alert is open. */
  relatedAlert?: string;
  policy?: PolicyMeta;
  application?: ApplicationMeta;
  activity: GovActivity[];
}
