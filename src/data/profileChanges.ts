import type { ProfileChange } from './types';

// Synthetic profile updates made by (or for) existing investors. Only the field that changed is
// recorded, never its old or new value. 'Pending review' = compliance must check before money moves.
export const PROFILE_CHANGES: ProfileChange[] = [
  { id: 'PC-01', investorId: 'INV-1001', type: 'Bank account', date: '2026-10-18', time: '21:47', summary: 'Changed withdrawal bank account', status: 'Pending review' },
  { id: 'PC-02', investorId: 'INV-1013', type: 'Source of wealth', date: '2026-10-12', time: '23:05', summary: 'Updated source of wealth', status: 'Pending review' },
  { id: 'PC-03', investorId: 'INV-1071', type: 'Bank account', date: '2026-09-30', time: '10:12', summary: 'Changed withdrawal bank account', status: 'Completed' },
  { id: 'PC-04', investorId: 'INV-1029', type: 'Investor classification', date: '2026-10-21', time: '15:30', summary: 'Updated investor classification', status: 'Pending review' },
  { id: 'PC-05', investorId: 'INV-1083', type: 'Investor type', date: '2026-10-07', time: '11:18', summary: 'Updated investor type', status: 'Completed' },
  { id: 'PC-06', investorId: 'INV-1047', type: 'Investor classification', date: '2026-09-25', time: '09:41', summary: 'Updated investor classification', status: 'Completed' },
  { id: 'PC-07', investorId: 'INV-1053', type: 'Phone number', date: '2026-10-20', time: '13:02', summary: 'Updated phone number', status: 'Completed' },
  { id: 'PC-08', investorId: 'INV-1089', type: 'Employment status', date: '2026-10-16', time: '19:24', summary: 'Updated employment status', status: 'Completed' },
  { id: 'PC-09', investorId: 'INV-1107', type: 'Phone number', date: '2026-10-05', time: '08:55', summary: 'Updated phone number', status: 'Completed' },
  { id: 'PC-10', investorId: 'INV-1019', type: 'Employer name', date: '2026-09-28', time: '16:37', summary: 'Updated employer name', status: 'Completed' },
  { id: 'PC-11', investorId: 'INV-1131', type: 'Purpose of investment', date: '2026-10-22', time: '10:06', summary: 'Updated purpose of investment', status: 'Pending review' },
  { id: 'PC-12', investorId: 'INV-1061', type: 'Address', date: '2026-10-19', time: '12:20', summary: 'Updated address', status: 'Pending review' },
  { id: 'PC-13', investorId: 'INV-1037', type: 'Industry / occupation', date: '2026-10-09', time: '14:44', summary: 'Updated industry / occupation', status: 'Completed' },
  { id: 'PC-14', investorId: 'INV-1095', type: 'Title', date: '2026-09-22', time: '17:15', summary: 'Updated title', status: 'Completed' },
  { id: 'PC-15', investorId: 'INV-1007', type: 'Bank account', date: '2026-10-14', time: '22:31', summary: 'Changed withdrawal bank account', status: 'Pending review' },
];
