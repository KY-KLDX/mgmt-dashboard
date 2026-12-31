import { CalendarDays } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ddmmyyyy } from '../../lib/format';

/** dd/mm/yyyy → ISO, or null when it is not a real date. */
function parse(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

/**
 * Date input that always reads day first (dd/mm/yyyy), whatever the browser's locale.
 * The native picker is kept behind the calendar button. The value stays ISO (yyyy-mm-dd).
 */
export function DateField({ id, value, onChange, min, max, label, className = '', size = 'md', disabled = false, disabledHint }: {
  id: string; value: string; onChange: (iso: string) => void; min?: string; max?: string; label: string; className?: string; size?: 'md' | 'sm';
  /** Greyed out and read-only, e.g. while a preset period is selected. */
  disabled?: boolean; disabledHint?: string;
}) {
  const [text, setText] = useState(ddmmyyyy(value));
  const [bad, setBad] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => { setText(ddmmyyyy(value)); setBad(false); }, [value]);

  const commit = () => {
    const iso = parse(text);
    if (iso && (!min || iso >= min) && (!max || iso <= max)) { setBad(false); if (iso !== value) onChange(iso); }
    else { setBad(true); window.setTimeout(() => { setText(ddmmyyyy(value)); setBad(false); }, 1200); }
  };
  const open = () => { const el = picker.current; if (!el) return; try { el.showPicker(); } catch { el.focus(); el.click(); } };

  return (
    <span className={`relative inline-flex items-center ${className}`}>
      <label htmlFor={id} className="sr-only">{label} (dd/mm/yyyy)</label>
      <input id={id} value={text} inputMode="numeric" placeholder="dd/mm/yyyy" aria-invalid={bad || undefined} disabled={disabled} title={disabled ? disabledHint : undefined}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
        className={`num rounded-lg border bg-surface pl-2.5 pr-8 text-ink ${size === 'sm' ? 'h-8 w-[124px] text-[12.5px]' : 'h-10 w-[128px] text-[13.5px]'} ${bad ? 'border-crit' : 'border-line'} disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-3`} />
      <button type="button" onClick={open} disabled={disabled} aria-label={`Pick ${label.toLowerCase()}`} className="absolute right-1.5 rounded p-1 text-ink-3 hover:bg-sunken hover:text-ink disabled:pointer-events-none disabled:opacity-50">
        <CalendarDays size={15} aria-hidden />
      </button>
      <input ref={picker} type="date" tabIndex={-1} aria-hidden min={min} max={max} value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)} className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0" />
    </span>
  );
}
