import type { Investor } from '../data/types';
import { INVESTORS } from '../data/investors';

/*
 * Investor identity for display. Since 15 Dec 2026 the dashboard shows full names next to the account ID, at the
 * product owner's request, to make comparisons easier (the names are synthetic). Contact and identity fields
 * (email, phone, IC number, address, date of birth) are never imported, so they cannot reach the page or an export.
 */

/** ID plus full name, e.g. "79702 · Irfan Goh 1116". Used in lists, tables, drawers and exports. */
export function investorLabel(inv: Pick<Investor, 'id' | 'name'>): string {
  return `${inv.id} · ${inv.name}`;
}

export const investorShortLabel = investorLabel;

const byId = new Map(INVESTORS.map((i) => [i.id, i]));

export function investorLabelById(id: string): string {
  const inv = byId.get(id);
  return inv ? investorLabel(inv) : id;
}

export function investorNameById(id: string): string {
  return byId.get(id)?.name ?? '';
}

/** Secondary line under an investor label. */
export function investorSubLabel(inv: Investor): string {
  return inv.investorType ?? 'Investor type not declared';
}

/** Matches on account ID or any part of the name. */
export function investorMatches(inv: Investor, q: string): boolean {
  const s = q.trim().toLowerCase();
  return inv.id.toLowerCase().includes(s) || inv.name.toLowerCase().includes(s);
}
