// Recording primitives for the Finance payment schedule: turn an edited line into a logged change.
import { AS_OF } from '../data/asOf';
import { type Entry, type InvoiceState, type StepState } from '../lib/selectors/fees';

export type Tone = 'crit' | 'warn' | 'good' | 'mute' | 'info';
export const ME = 'Finance User (you)';

export type Op =
  | { type: 'entry'; key: string; entry: Entry; tranche: string; field: string; was: string; now: string }
  | { type: 'inv'; id: string; rec: { date: string; ref: string; by: string }; tranche: string; field: string; was: string; now: string }
  /** Untick a line: drop this browser's own entries for a step, or its invoice receipt. */
  | { type: 'clear'; key: string; inv: boolean; tranche: string; field: string; was: string; now: string };
export interface Change { key: string; at: string; tranche: string; field: string; was: string; now: string; by: string }
export interface Editor { apply: (ops: Op[]) => void; undo: () => void; canUndo: boolean; log: Change[] }

/**
 * Tick a schedule line as done (decided 29 Dec: no bank ref or date, just a checkbox).
 * Records whatever is still outstanding: the rest of the issuer payment, every investor paid, the release, or the invoice.
 */
export function doneOp(x: StepState | null, i: InvoiceState | null, label: string, tranche: string): Op {
  if (i) return { type: 'inv', id: i.inv.id, rec: { date: AS_OF, ref: 'Ticked done', by: ME }, tranche, field: `Marked done · ${i.inv.id} ${i.inv.fee}`, was: 'Unpaid', now: 'Done' };
  const s = x!;
  const entry: Entry = { date: AS_OF, by: ME, ref: 'Ticked done' };
  if (s.step.kind === 'issuer') entry.amount = Math.max(0, (s.step.amount ?? 0) - s.received);
  else if (s.step.kind === 'investors') entry.count = s.step.total ?? 0;
  else entry.amount = s.step.amount;
  return { type: 'entry', key: s.step.key, entry, tranche, field: `Marked done · ${label}`, was: 'Open', now: 'Done' };
}

export const undoneOp = (key: string, inv: boolean, label: string, tranche: string): Op =>
  ({ type: 'clear', key, inv, tranche, field: `Marked not done · ${label}`, was: 'Done', now: 'Open' });
