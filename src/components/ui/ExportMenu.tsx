import { Download } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { EXPORT_FORMATS, exportTable, type ExportTable } from '../../lib/export';
import { useApp } from '../../state/AppState';

/** Closes a popover on Escape or a click outside `ref`. */
export function useDismiss(ref: RefObject<HTMLElement>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, close, ref]);
}

/** Icon-only download button with a CSV / Excel / PDF menu. `table` is built on demand, so it always matches the screen. */
export function ExportMenu({ label, table, note = 'All rows in this view' }: { label: string; table: () => ExportTable; note?: string }) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useDismiss(ref, open, close);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open}
        className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-ink-2 hover:bg-sunken hover:text-ink">
        <Download size={15} aria-hidden />
      </button>
      {open && (
        <div role="menu" aria-label={label} className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-line bg-surface p-1 shadow-lift animate-fadein"
          onKeyDown={(e) => {
            const items = [...(e.currentTarget.querySelectorAll('[role=menuitem]') as NodeListOf<HTMLButtonElement>)];
            const i = items.indexOf(document.activeElement as HTMLButtonElement);
            if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
          }}>
          {EXPORT_FORMATS.map((f, i) => (
            <button key={f.key} role="menuitem" type="button" autoFocus={i === 0}
              onClick={() => { close(); void exportTable(table(), f.key, toast); }}
              className="flex w-full items-center rounded-lg px-3 py-2 text-left text-[13px] hover:bg-sunken focus:bg-sunken focus:outline-none">
              {f.label}
            </button>
          ))}
          <p className="px-3 pb-1.5 pt-1 text-[11px] text-ink-3">{note}</p>
        </div>
      )}
    </div>
  );
}
