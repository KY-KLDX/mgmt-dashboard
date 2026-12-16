/**
 * Synthetic post-close workflow per tranche: confirm successful subscribers → mint tokens →
 * allocate tokens to investor wallets → release funds to the issuer.
 * `allocatedPending` is how many confirmed investors are still waiting for their tokens.
 */
export interface AllocationSpec {
  trancheId: string;
  confirmedOn: string | null;
  mintedOn: string | null;
  allocatedOn: string | null;
  allocatedPending: number;
  releasedOn: string | null;
  blocker: string | null;
}

export const ALLOCATIONS: AllocationSpec[] = [
  { trancheId: 'TR-2617', confirmedOn: '2026-12-25', mintedOn: '2026-12-28', allocatedOn: null, allocatedPending: 3, releasedOn: null, blocker: '3 investor wallets awaiting re-verification; release scheduled 3 Jan' },
  { trancheId: 'TR-2616', confirmedOn: '2026-12-11', mintedOn: null, allocatedOn: null, allocatedPending: 0, releasedOn: null, blocker: 'Minting on hold: issuer CP board resolution outstanding (signing 1 Jan)' },
  { trancheId: 'TR-2609', confirmedOn: '2026-11-20', mintedOn: '2026-11-22', allocatedOn: '2026-11-23', allocatedPending: 0, releasedOn: '2026-11-24', blocker: null },
  { trancheId: 'TR-2608', confirmedOn: '2026-10-23', mintedOn: '2026-10-25', allocatedOn: '2026-10-26', allocatedPending: 0, releasedOn: '2026-10-27', blocker: null },
];
