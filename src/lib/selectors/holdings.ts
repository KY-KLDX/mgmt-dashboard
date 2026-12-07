import { AS_OF } from '../../data/asOf';
import { SUBSCRIPTIONS } from '../../data/investors';
import { TRADES, tradeCash } from '../../data/trades';

/** Face amount an investor holds in a tranche at a date: allocated subscriptions + bought − sold. */
export function holdingOf(investorId: string, trancheId: string, at = AS_OF): number {
  const alloc = SUBSCRIPTIONS.filter((s) => s.investorId === investorId && s.trancheId === trancheId && s.status === 'Allocated').reduce((a, s) => a + s.amount, 0);
  return alloc + tradeDelta(investorId, trancheId, at);
}

/** Net face amount traded into (+) or out of (−) a tranche by an investor up to a date. */
export function tradeDelta(investorId: string, trancheId: string, at = AS_OF): number {
  let d = 0;
  for (const t of TRADES) {
    if (t.trancheId !== trancheId || t.date > at) continue;
    if (t.buyerId === investorId) d += t.face;
    if (t.sellerId === investorId) d -= t.face;
  }
  return d;
}

/** Holdings per investor for one tranche at a date (only positive holdings). */
export function holdersOf(trancheId: string, at = AS_OF): Map<string, number> {
  const ids = new Set([
    ...SUBSCRIPTIONS.filter((s) => s.trancheId === trancheId && s.status === 'Allocated').map((s) => s.investorId),
    ...TRADES.filter((t) => t.trancheId === trancheId && t.date <= at).flatMap((t) => [t.buyerId, t.sellerId]),
  ]);
  const out = new Map<string, number>();
  for (const id of ids) { const h = holdingOf(id, trancheId, at); if (h > 0) out.set(id, h); }
  return out;
}

/** Wallet effect of trades for an investor up to a date: sale proceeds − purchase cost. */
export function tradeCashNet(investorId: string, at = AS_OF): number {
  return TRADES.filter((t) => t.date <= at).reduce((a, t) => a + (t.sellerId === investorId ? tradeCash(t) : 0) - (t.buyerId === investorId ? tradeCash(t) : 0), 0);
}

export const tradesIn = (start: string, end: string) => TRADES.filter((t) => t.date >= start && t.date <= end);
