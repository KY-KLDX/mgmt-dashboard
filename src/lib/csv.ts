/** CSV text from rows; strings are quoted. */
export function csv(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((c) => (typeof c === 'number' ? String(c) : `"${String(c ?? '').replace(/"/g, '""')}"`)).join(',')).join('\n');
}

/** Hands a file to the viewer through the artifact viewer's downloads capability (asks the viewer to confirm). */
export async function download(name: string, text: string | Uint8Array, toast: (t: string, tone?: 'success' | 'info') => void) {
  type Downloads = { save: (r: { filename: string; data: string | Uint8Array }) => Promise<{ status: string }> };
  const claude = (window as unknown as { claude?: { use: (n: string) => Promise<Downloads | null> } }).claude;
  try {
    const d = claude ? await claude.use('downloads') : null;
    if (!d) return toast('Export is not available in this view', 'info');
    const r = await d.save({ filename: name, data: text });
    if (r.status === 'saved') toast(`Exported ${name}`);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code !== 'declined' && code !== 'dismissed') toast('Export was not saved', 'info');
  }
}
