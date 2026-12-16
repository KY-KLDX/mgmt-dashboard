/**
 * Synthetic groups of investor accounts that share a device or a bank account (by account ID).
 * Trading between accounts in the same group raises a surveillance alert.
 */
export const LINKED_GROUPS: { id: string; reason: 'Shared device' | 'Shared bank account'; ids: string[] }[] = [
  { id: 'LNK-1', reason: 'Shared device', ids: ['33207', '82739'] },
  { id: 'LNK-2', reason: 'Shared bank account', ids: ['15886', '79919'] },
];
