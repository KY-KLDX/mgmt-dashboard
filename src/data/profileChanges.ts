import type { ProfileChange } from './types';

// Synthetic profile updates made by (or for) existing investors. Only the field that changed is
// recorded, never its old or new value. 'Pending review' = compliance must check before money moves.
export const PROFILE_CHANGES: ProfileChange[] = [
  { id: 'PC-01', investorId: '63024', type: 'Bank account', date: '2026-12-26', time: '21:47', summary: 'Changed withdrawal bank account', status: 'Pending review' },
  { id: 'PC-02', investorId: '82750', type: 'Source of wealth', date: '2026-12-20', time: '23:05', summary: 'Updated source of wealth', status: 'Pending review' },
  { id: 'PC-03', investorId: '18156', type: 'Bank account', date: '2026-12-08', time: '10:12', summary: 'Changed withdrawal bank account', status: 'Completed' },
  { id: 'PC-04', investorId: '13621', type: 'Investor classification', date: '2026-12-29', time: '15:30', summary: 'Updated investor classification', status: 'Pending review' },
  { id: 'PC-05', investorId: '51194', type: 'Investor type', date: '2026-12-15', time: '11:18', summary: 'Updated investor type', status: 'Completed' },
  { id: 'PC-06', investorId: '18807', type: 'Investor classification', date: '2026-12-03', time: '09:41', summary: 'Updated investor classification', status: 'Completed' },
  { id: 'PC-07', investorId: '88803', type: 'Phone number', date: '2026-12-28', time: '13:02', summary: 'Updated phone number', status: 'Completed' },
  { id: 'PC-08', investorId: '96054', type: 'Employment status', date: '2026-12-24', time: '19:24', summary: 'Updated employment status', status: 'Completed' },
  { id: 'PC-09', investorId: '91441', type: 'Phone number', date: '2026-12-13', time: '08:55', summary: 'Updated phone number', status: 'Completed' },
  { id: 'PC-10', investorId: '89840', type: 'Employer name', date: '2026-12-06', time: '16:37', summary: 'Updated employer name', status: 'Completed' },
  { id: 'PC-11', investorId: '72550', type: 'Purpose of investment', date: '2026-12-30', time: '10:06', summary: 'Updated purpose of investment', status: 'Pending review' },
  { id: 'PC-12', investorId: '70339', type: 'Address', date: '2026-12-27', time: '12:20', summary: 'Updated address', status: 'Pending review' },
  { id: 'PC-13', investorId: '66731', type: 'Industry / occupation', date: '2026-12-17', time: '14:44', summary: 'Updated industry / occupation', status: 'Completed' },
  { id: 'PC-14', investorId: '64598', type: 'Title', date: '2026-11-30', time: '17:15', summary: 'Updated title', status: 'Completed' },
  { id: 'PC-15', investorId: '35942', type: 'Bank account', date: '2026-12-22', time: '22:31', summary: 'Changed withdrawal bank account', status: 'Pending review' },
];
