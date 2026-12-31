// Back-office admin accounts (synthetic). Staff are shown by role title, never by email or phone.
// Each account's approvalRef should point at an approved 'Access request' item in the governance tracker
// (src/data/governance.ts); the dashboard checks that link. A real feed from the admin console and the tracker is a
// placeholder for now.
import type { ISODate } from './types';

export type AdminRole = 'Super admin' | 'Operations' | 'Finance' | 'Compliance' | 'Read-only';
export const ADMIN_ROLES: AdminRole[] = ['Super admin', 'Operations', 'Finance', 'Compliance', 'Read-only'];

export interface AdminAccount {
  id: string;
  /** Staff display name (synthetic). */
  name: string;
  role: AdminRole;
  createdOn: ISODate;
  createdBy: string;
  approvedBy: string | null;
  /** Governance tracker item that approved the access, or null if none was raised. */
  approvalRef: string | null;
  lastSignIn: ISODate | null;
  status: 'Active' | 'Disabled';
}

const a = (id: string, name: string, role: AdminRole, createdOn: ISODate, createdBy: string, approvedBy: string | null, approvalRef: string | null, lastSignIn: ISODate | null, status: AdminAccount['status'] = 'Active'): AdminAccount =>
  ({ id, name, role, createdOn, createdBy, approvedBy, approvalRef, lastSignIn, status });

const CTO = 'Chief Technology Officer';
const RISK = 'Head of Risk';

export const ADMIN_ACCOUNTS: AdminAccount[] = [
  a('ADM-01', 'Hafiz Rahman', 'Super admin', '2023-03-01', CTO, 'CEO', 'GOV-123', '2026-12-31'),
  a('ADM-02', 'Mei Lin Tan', 'Super admin', '2023-03-01', CTO, 'CEO', 'GOV-123', '2026-12-30'),
  a('ADM-03', 'Ravi Kumar', 'Operations', '2024-01-15', CTO, RISK, 'GOV-123', '2026-12-31'),
  a('ADM-04', 'Siti Aminah', 'Operations', '2024-01-15', CTO, RISK, 'GOV-123', '2026-12-29'),
  a('ADM-05', 'Daniel Wong', 'Operations', '2024-06-03', CTO, RISK, 'GOV-123', '2026-08-14'),
  a('ADM-06', 'Nurul Huda', 'Finance', '2024-02-20', CTO, 'Head of Finance', 'GOV-123', '2026-12-31'),
  a('ADM-07', 'Jason Lee', 'Finance', '2024-02-20', CTO, 'Head of Finance', 'GOV-123', '2026-12-28'),
  a('ADM-08', 'Aisyah Karim', 'Compliance', '2024-04-08', CTO, RISK, 'GOV-123', '2026-12-30'),
  a('ADM-09', 'Kevin Ong', 'Compliance', '2024-04-08', CTO, RISK, 'GOV-123', '2026-07-02'),
  a('ADM-10', 'Farah Ismail', 'Read-only', '2024-09-10', CTO, RISK, 'GOV-123', '2026-12-15'),
  a('ADM-11', 'Ahmad Zaki', 'Read-only', '2024-09-10', CTO, RISK, 'GOV-123', '2026-05-20'),
  a('ADM-12', 'Grace Lim', 'Operations', '2025-05-12', CTO, RISK, 'GOV-123', '2026-12-31'),
  a('ADM-13', 'Imran Shah', 'Operations', '2026-02-12', CTO, 'Head of Operations', 'GOV-124', '2026-12-31'),
  a('ADM-14', 'Chloe Tan', 'Operations', '2026-02-12', CTO, 'Head of Operations', 'GOV-124', '2026-12-30'),
  a('ADM-15', 'Haris Yusof', 'Operations', '2026-02-12', CTO, 'Head of Operations', 'GOV-124', null),
  a('ADM-16', 'Priya Nair', 'Finance', '2026-06-05', CTO, 'Head of Finance', 'GOV-125', '2026-12-31'),
  a('ADM-17', 'Marcus Teo', 'Finance', '2026-06-05', CTO, 'Head of Finance', 'GOV-125', '2026-12-22'),
  a('ADM-18', 'Liyana Aziz', 'Compliance', '2026-09-16', CTO, 'Head of Compliance', 'GOV-126', '2026-12-31'),
  a('ADM-19', 'Bryan Goh', 'Compliance', '2026-09-16', CTO, 'Head of Compliance', 'GOV-126', '2026-12-29'),
  a('ADM-20', 'Sarah Chong', 'Read-only', '2026-09-16', CTO, 'Head of Compliance', 'GOV-126', null),
  a('ADM-21', 'Zul Hakim', 'Read-only', '2026-09-16', CTO, 'Head of Compliance', 'GOV-126', '2026-12-10'),
  // Planted: Super admin created before its access request was approved (GOV-127 is still in review).
  a('ADM-22', 'Vendor Support (Techlink)', 'Super admin', '2026-12-18', CTO, null, 'GOV-127', '2026-12-30'),
  // Planted: created with no access request at all, and approved by the same person who created it.
  a('ADM-23', 'Eric Chan', 'Finance', '2026-11-04', 'Head of Finance', 'Head of Finance', null, '2026-12-31'),
  // A leaver, already disabled (kept for the audit trail).
  a('ADM-24', 'Tommy Lau', 'Operations', '2024-01-15', CTO, RISK, 'GOV-123', '2025-11-28', 'Disabled'),
];
