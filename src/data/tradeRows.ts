import type { ISODate } from './types';

/**
 * Synthetic secondary-market trades between investors (by account ID).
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
  ['2026-09-15', 'TR-2603', '24399', '48738', 150_000, 100.4],
  ['2026-09-22', 'TR-2601', '82750', '79919', 100_000, 100.1],
  ['2026-09-29', 'TR-2604', '35942', '63024', 200_000, 99.8],
  ['2026-10-06', 'TR-2605', '29275', '91353', 80_000, 100.0],
  ['2026-10-13', 'TR-2606', '89840', '72516', 250_000, 100.3],
  ['2026-10-20', 'TR-2603', '45987', '47598', 60_000, 100.6],
  ['2026-10-27', 'TR-2601', '45987', '87173', 90_000, 100.2],
  ['2026-11-03', 'TR-2604', '24399', '89840', 150_000, 100.1],
  ['2026-11-10', 'TR-2607', '45987', '44318', 120_000, 101.0],
  ['2026-11-17', 'TR-2605', '24399', '63024', 120_000, 100.4],
  ['2026-11-24', 'TR-2606', '35942', '48738', 200_000, 100.5],
  ['2026-12-01', 'TR-2608', '29275', '82750', 250_000, 99.6],
  ['2026-12-08', 'TR-2603', '89840', '72516', 180_000, 100.8],
  ['2026-12-10', 'TR-2607', '89840', '42427', 100_000, 100.2],
  ['2026-12-14', 'TR-2608', '35942', '45987', 200_000, 99.9],
  ['2026-12-16', 'TR-2609', '63024', '65572', 80_000, 100.0],
  ['2026-12-20', 'TR-2601', '24399', '72516', 150_000, 100.3],
  ['2026-12-22', 'TR-2604', '15886', '79919', 60_000, 100.0],
  ['2026-12-24', 'TR-2609', '82750', '89840', 150_000, 100.2],
  ['2026-12-27', 'TR-2606', '82750', '44318', 100_000, 100.4],
  ['2026-12-28', 'TR-2607', '82739', '33207', 90_000, 100.1],
  ['2026-12-29', 'TR-2607', '44318', '35942', 110_000, 91.0],
  ['2026-12-30', 'TR-2604', '29275', '91353', 100_000, 100.2],
  ['2026-12-31', 'TR-2605', '72516', '47598', 70_000, 100.1],
  // TRD-025: planted anomaly, the buyer pays more than their wallet holds.
  ['2026-12-29', 'TR-2603', '72516', '64598', 60_000, 100.0],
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
