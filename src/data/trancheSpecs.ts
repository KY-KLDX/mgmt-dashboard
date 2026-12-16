import type { Product, Tranche, TrancheStage } from './types';

/*
 * Tranche definitions. `target` here is the planned size before scaling: tranche targets are rescaled from the
 * investors' CSV money in tranches.ts (see subscriptionPlan.ts), keeping each tranche's planned fill.
 */
export interface Spec {
  id: string;
  name: string;
  issuerId: string;
  open: string;
  close: string;
  tenor: number;
  fee: number;
  profit: number;
  target: number;
  /** Planned fulfilment used by the generator to size subscriptions. */
  fill: number;
  stage: TrancheStage;
  issueLag?: number;
  /** Defaults to Investment note. */
  product?: Product;
  notes?: string[];
  exceptions?: Tranche['exceptions'];
}

export const SPECS: Spec[] = [
  // 2023–2024: earlier, smaller notes, all matured and repaid (synthetic history so the CSV's past subscriptions have a home).
  { id: 'TR-2303', name: 'Meranti Hartanah Note 2023', issuerId: 'ISS-05', open: '2023-10-09', close: '2023-10-27', tenor: 12, fee: 0.04, profit: 0.095, target: 1_000_000, fill: 1.0, stage: 'Matured' },
  { id: 'TR-2403', name: 'Bayu Lestari Solar Note 2024', issuerId: 'ISS-02', open: '2024-09-02', close: '2024-09-20', tenor: 12, fee: 0.035, profit: 0.09, target: 1_500_000, fill: 0.98, stage: 'Matured' },
  { id: 'TR-2404', name: 'Meranti Hartanah Note 2024', issuerId: 'ISS-05', open: '2024-11-04', close: '2024-11-22', tenor: 12, fee: 0.04, profit: 0.1, target: 2_000_000, fill: 1.0, stage: 'Matured' },
  { id: 'TR-2501', name: 'Selatan Agro Note 1', issuerId: 'ISS-01', open: '2025-10-22', close: '2025-11-09', tenor: 6, fee: 0.03, profit: 0.085, target: 2_500_000, fill: 0.92, stage: 'Matured' },
  { id: 'TR-2502', name: 'Bayu Lestari Solar Note 1', issuerId: 'ISS-02', open: '2025-11-19', close: '2025-12-07', tenor: 6, fee: 0.035, profit: 0.09, target: 3_000_000, fill: 0.97, stage: 'Matured' },
  { id: 'TR-2503', name: 'Teratak Logistics Note 1', issuerId: 'ISS-03', open: '2025-12-17', close: '2026-01-04', tenor: 6, fee: 0.0275, profit: 0.08, target: 2_000_000, fill: 1.0, stage: 'Matured' },
  { id: 'TR-2601', name: 'Cendana Healthcare Note 1', issuerId: 'ISS-04', open: '2026-01-28', close: '2026-02-15', tenor: 12, fee: 0.0325, profit: 0.088, target: 3_500_000, fill: 0.88, stage: 'Issued / Settled' },
  {
    id: 'TR-2602', name: 'Meranti Hartanah Note 1', issuerId: 'ISS-05', open: '2026-02-18', close: '2026-03-08', tenor: 9, fee: 0.04, profit: 0.1, target: 4_000_000, fill: 0.95, stage: 'Matured',
    notes: ['Principal repaid in full on 11 Dec 2026 after the issuer topped up its sinking fund.'],
  },
  // Short-tenor 2026 notes (trade financing), already repaid.
  { id: 'TR-2630', name: 'Bayu Lestari Solar Short Note', issuerId: 'ISS-02', open: '2026-04-20', close: '2026-05-08', tenor: 4, fee: 0.03, profit: 0.07, target: 4_000_000, fill: 0.97, stage: 'Matured' },
  { id: 'TR-2631', name: 'Kilau Halal Foods Trade Note', issuerId: 'ISS-06', open: '2026-07-27', close: '2026-08-14', tenor: 3, fee: 0.03, profit: 0.07, target: 3_500_000, fill: 1.0, stage: 'Matured' },
  { id: 'TR-2632', name: 'Teratak Logistics Trade Note', issuerId: 'ISS-03', open: '2026-09-14', close: '2026-10-02', tenor: 2, fee: 0.0275, profit: 0.065, target: 3_000_000, fill: 0.95, stage: 'Matured' },
  { id: 'TR-2603', name: 'Kilau Halal Foods Note 1', issuerId: 'ISS-06', open: '2026-03-18', close: '2026-04-05', tenor: 12, fee: 0.03, profit: 0.085, target: 3_000_000, fill: 1.0, stage: 'Issued / Settled' },
  { id: 'TR-2604', name: 'Bayu Lestari Green Sukuk 1', product: 'Bond / sukuk', issuerId: 'ISS-02', open: '2026-04-15', close: '2026-05-03', tenor: 12, fee: 0.035, profit: 0.09, target: 4_000_000, fill: 0.96, stage: 'Issued / Settled' },
  {
    id: 'TR-2605', name: 'Arus Marine Note 1', issuerId: 'ISS-07', open: '2026-05-20', close: '2026-06-07', tenor: 12, fee: 0.0425, profit: 0.105, target: 3_500_000, fill: 0.74, stage: 'Issued / Settled',
    exceptions: [{ date: '2026-06-07', text: 'Closed at 74% of target; issuer accepted reduced issuance size.', resolved: true }],
  },
  { id: 'TR-2606', name: 'Selatan Agro Income Fund', product: 'Fund', issuerId: 'ISS-01', open: '2026-06-17', close: '2026-07-05', tenor: 12, fee: 0.03, profit: 0.085, target: 4_000_000, fill: 1.0, stage: 'Issued / Settled' },
  { id: 'TR-2607', name: 'Permata EduTech Equity', product: 'Equity', issuerId: 'ISS-08', open: '2026-07-15', close: '2026-08-02', tenor: 12, fee: 0.0375, profit: 0.095, target: 3_000_000, fill: 0.9, stage: 'Issued / Settled' },
  { id: 'TR-2608', name: 'Lintas Fibre Bond 1', product: 'Bond / sukuk', issuerId: 'ISS-09', open: '2026-08-19', close: '2026-09-06', tenor: 18, fee: 0.025, profit: 0.078, target: 5_000_000, fill: 0.98, stage: 'Issued / Settled' },
  { id: 'TR-2609', name: 'Cendana Healthcare Note 2', issuerId: 'ISS-04', open: '2026-09-16', close: '2026-10-04', tenor: 12, fee: 0.0325, profit: 0.088, target: 4_500_000, fill: 1.0, stage: 'Issued / Settled' },
  // October and November 2026: closed and issued (synthetic history).
  {
    id: 'TR-2610', name: 'Teratak Logistics Note 2', issuerId: 'ISS-03', open: '2026-10-07', close: '2026-10-25', tenor: 12, fee: 0.0275, profit: 0.08, target: 4_000_000, fill: 0.93, stage: 'Issued / Settled', issueLag: 26,
    exceptions: [{ date: '2026-11-13', text: 'Issuance slipped from 1 Nov to 20 Nov: CP board resolution signed 16 Nov.', resolved: true }],
  },
  { id: 'TR-2611', name: 'Kilau Halal Foods Note 2', issuerId: 'ISS-06', open: '2026-10-21', close: '2026-11-08', tenor: 12, fee: 0.03, profit: 0.085, target: 3_500_000, fill: 0.99, stage: 'Issued / Settled', issueLag: 10 },
  { id: 'TR-2612', name: 'Meranti Hartanah Note 2', issuerId: 'ISS-05', open: '2026-10-28', close: '2026-11-22', tenor: 12, fee: 0.04, profit: 0.1, target: 5_000_000, fill: 1.0, stage: 'Issued / Settled' },
  {
    id: 'TR-2613', name: 'Arus Marine Note 2', issuerId: 'ISS-07', open: '2026-10-30', close: '2026-11-19', tenor: 12, fee: 0.0425, profit: 0.105, target: 4_000_000, fill: 0.58, stage: 'Issued / Settled', issueLag: 7,
    exceptions: [{ date: '2026-11-19', text: 'Closed at 58% of target after a CEO decision on 16 Nov; issuer accepted reduced issuance.', resolved: true }],
  },
  { id: 'TR-2614', name: 'Lintas Fibre Bond 2', product: 'Bond / sukuk', issuerId: 'ISS-09', open: '2026-11-11', close: '2026-12-06', tenor: 18, fee: 0.025, profit: 0.078, target: 6_000_000, fill: 0.9, stage: 'Issued / Settled' },
  { id: 'TR-2615', name: 'Permata EduTech Note 2', issuerId: 'ISS-08', open: '2026-11-26', close: '2026-12-13', tenor: 12, fee: 0.0375, profit: 0.095, target: 3_000_000, fill: 0.96, stage: 'Issued / Settled' },
  // Live as at 31 Dec 2026.
  {
    id: 'TR-2616', name: 'Teratak Logistics Note 3', issuerId: 'ISS-03', open: '2026-11-22', close: '2026-12-10', tenor: 12, fee: 0.0275, profit: 0.08, target: 4_000_000, fill: 0.93, stage: 'Closed', issueLag: 26,
    notes: ['Allocation completed 10 Dec. Issuance awaiting issuer conditions-precedent documents.'],
    exceptions: [{ date: '2026-12-29', text: 'Issuance date slipped from 17 Dec to 5 Jan: CP board resolution outstanding.', resolved: false }],
  },
  { id: 'TR-2617', name: 'Kilau Halal Foods Note 3', issuerId: 'ISS-06', open: '2026-12-06', close: '2026-12-24', tenor: 12, fee: 0.03, profit: 0.085, target: 3_500_000, fill: 0.99, stage: 'Closed', issueLag: 10 },
  {
    id: 'TR-2618', name: 'Meranti Hartanah Note 3', issuerId: 'ISS-05', open: '2026-12-13', close: '2027-01-07', tenor: 12, fee: 0.04, profit: 0.1, target: 5_000_000, fill: 1.01, stage: 'Fully Subscribed',
    notes: ['Full subscription reached 20 Dec. Requests remain pending until allocation at close.'],
  },
  {
    id: 'TR-2619', name: 'Arus Marine Note 3', issuerId: 'ISS-07', open: '2026-12-15', close: '2027-01-04', tenor: 12, fee: 0.0425, profit: 0.105, target: 4_000_000, fill: 0.62, stage: 'Open',
    exceptions: [{ date: '2026-12-28', text: 'Subscription pace below plan for second consecutive week.', resolved: false }],
  },
  { id: 'TR-2620', name: 'Lintas Fibre Bond 3', product: 'Bond / sukuk', issuerId: 'ISS-09', open: '2026-12-27', close: '2027-01-21', tenor: 18, fee: 0.025, profit: 0.078, target: 6_000_000, fill: 0.45, stage: 'Open' },
  { id: 'TR-2621', name: 'Permata EduTech Note 3', issuerId: 'ISS-08', open: '2027-01-11', close: '2027-01-28', tenor: 12, fee: 0.0375, profit: 0.095, target: 3_000_000, fill: 0, stage: 'Upcoming' },
];

