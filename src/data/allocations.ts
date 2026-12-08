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
  { trancheId: 'TR-2617', confirmedOn: '2026-12-02', mintedOn: '2026-12-05', allocatedOn: null, allocatedPending: 3, releasedOn: null, blocker: '3 investor wallets awaiting re-verification; release scheduled 11 Dec' },
  { trancheId: 'TR-2616', confirmedOn: '2026-11-18', mintedOn: null, allocatedOn: null, allocatedPending: 0, releasedOn: null, blocker: 'Minting on hold: issuer CP board resolution outstanding (signing 9 Dec)' },
  { trancheId: 'TR-2609', confirmedOn: '2026-10-28', mintedOn: '2026-10-30', allocatedOn: '2026-10-31', allocatedPending: 0, releasedOn: '2026-11-01', blocker: null },
  { trancheId: 'TR-2608', confirmedOn: '2026-09-30', mintedOn: '2026-10-02', allocatedOn: '2026-10-03', allocatedPending: 0, releasedOn: '2026-10-04', blocker: null },
];
