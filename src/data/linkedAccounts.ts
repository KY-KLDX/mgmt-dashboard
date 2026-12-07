/**
 * Synthetic groups of investor accounts that share a device or a bank account (IDs only).
 * Trading between accounts in the same group raises a surveillance alert.
 */
export const LINKED_GROUPS: { id: string; reason: 'Shared device' | 'Shared bank account'; ids: string[] }[] = [
  { id: 'LNK-1', reason: 'Shared device', ids: ['INV-1031', 'INV-1043'] },
  { id: 'LNK-2', reason: 'Shared bank account', ids: ['INV-1041', 'INV-1119'] },
];
