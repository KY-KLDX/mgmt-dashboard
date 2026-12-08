import type { ISODate } from './types';

/**
 * Synthetic secondary-market trades between investors (IDs only, no names).
 * A trade moves part of a holding from seller to buyer, so tranche totals never change:
 * holdings = allocated subscriptions + bought − sold (see lib/selectors/holdings.ts).
 * Rules kept by scripts/verify-data.ts: issued tranches only, a seller never sells more than they hold,
 * the buyer is fully verified on the trade date and can pay from the wallet, except TRD-025, a planted
 * "spend exceeds wallet" anomaly (the buyer's wallet goes below zero; see Account alerts).
 */
export interface Trade {
  id: string;
  date: ISODate;
  trancheId: string;
  sellerId: string;
  buyerId: string;
  /** Face (principal) amount traded, RM. */
  face: number;
  /** Price as % of face. */
  pricePct: number;
}

type Row = [ISODate, string, string, string, number, number];
const ROWS: Row[] = [
  ['2026-08-23', 'TR-2603', 'INV-1017', 'INV-1059', 150_000, 100.4],
  ['2026-08-30', 'TR-2601', 'INV-1013', 'INV-1119', 100_000, 100.1],
  ['2026-09-06', 'TR-2604', 'INV-1007', 'INV-1001', 200_000, 99.8],
  ['2026-09-13', 'TR-2605', 'INV-1023', 'INV-1115', 80_000, 100.0],
  ['2026-09-20', 'TR-2606', 'INV-1019', 'INV-1011', 250_000, 100.3],
  ['2026-09-27', 'TR-2603', 'INV-1005', 'INV-1113', 60_000, 100.6],
  ['2026-10-04', 'TR-2601', 'INV-1005', 'INV-1121', 90_000, 100.2],
  ['2026-10-11', 'TR-2604', 'INV-1017', 'INV-1019', 150_000, 100.1],
  ['2026-10-18', 'TR-2607', 'INV-1005', 'INV-1025', 120_000, 101.0],
  ['2026-10-25', 'TR-2605', 'INV-1017', 'INV-1001', 120_000, 100.4],
  ['2026-11-01', 'TR-2606', 'INV-1007', 'INV-1059', 200_000, 100.5],
  ['2026-11-08', 'TR-2608', 'INV-1023', 'INV-1013', 250_000, 99.6],
  ['2026-11-15', 'TR-2603', 'INV-1019', 'INV-1011', 180_000, 100.8],
  ['2026-11-17', 'TR-2607', 'INV-1019', 'INV-1127', 100_000, 100.2],
  ['2026-11-21', 'TR-2608', 'INV-1007', 'INV-1005', 200_000, 99.9],
  ['2026-11-23', 'TR-2609', 'INV-1001', 'INV-1125', 80_000, 100.0],
  ['2026-11-27', 'TR-2601', 'INV-1017', 'INV-1011', 150_000, 100.3],
  ['2026-11-29', 'TR-2604', 'INV-1041', 'INV-1119', 60_000, 100.0],
  ['2026-12-01', 'TR-2609', 'INV-1013', 'INV-1019', 150_000, 100.2],
  ['2026-12-04', 'TR-2606', 'INV-1013', 'INV-1025', 100_000, 100.4],
  ['2026-12-05', 'TR-2607', 'INV-1043', 'INV-1031', 90_000, 100.1],
  ['2026-12-06', 'TR-2607', 'INV-1025', 'INV-1007', 110_000, 91.0],
  ['2026-12-07', 'TR-2604', 'INV-1023', 'INV-1115', 100_000, 100.2],
  ['2026-12-08', 'TR-2605', 'INV-1011', 'INV-1113', 70_000, 100.1],
  // TRD-025: planted anomaly, the buyer pays more than their wallet holds.
  ['2026-12-06', 'TR-2603', 'INV-1011', 'INV-1095', 60_000, 100.0],
];

/**
 * Planned trades. The generator in investors.ts keeps each date, seller, buyer, size and price, but moves a trade
 * to another tranche the seller actually holds when the planned one is not held (allocations are generated), so
 * a seller never sells more than they hold. Read TRADES from './trades'.
 */
export const TRADE_PLAN: Trade[] = ROWS.map(([date, trancheId, sellerId, buyerId, face, pricePct], i) => ({
  id: `TRD-${String(i + 1).padStart(3, '0')}`, date, trancheId, sellerId, buyerId, face, pricePct,
}));

/** Cash paid by the buyer (and received by the seller), RM. */
export const tradeCash = (t: Trade) => Math.round((t.face * t.pricePct) / 100);
