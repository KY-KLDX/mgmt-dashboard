// Table exports: CSV, Excel (.xlsx) and PDF, written in-house so the single-file build needs no extra library.
// The xlsx is a minimal Office Open XML workbook in an uncompressed zip; the PDF is a plain paginated table.
import { AS_OF } from '../data/asOf';
import { csv, download } from './csv';

export type Cell = string | number | null | undefined;
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';
export interface ExportTable {
  /** File name without extension, e.g. "kldx-account-alerts". */
  name: string;
  /** Title printed at the top of the PDF and used as the sheet name. */
  title: string;
  header: string[];
  rows: Cell[][];
}

export const EXPORT_FORMATS: { key: ExportFormat; label: string }[] = [
  { key: 'csv', label: 'CSV' },
  { key: 'xlsx', label: 'Excel (.xlsx)' },
  { key: 'pdf', label: 'PDF' },
];

export function exportBytes(t: ExportTable, format: ExportFormat): string | Uint8Array {
  if (format === 'csv') return csv([t.header, ...t.rows]);
  return format === 'xlsx' ? toXlsx(t) : toPdf(t);
}

export function exportTable(t: ExportTable, format: ExportFormat, toast: (m: string, tone?: 'success' | 'info') => void) {
  return download(`${t.name}.${format}`, exportBytes(t, format), toast);
}

// ---- zip (store, no compression) -------------------------------------------------------------

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: { name: string; data: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (v: DataView, o: number, n: number) => v.setUint16(o, n, true);
  const u32 = (v: DataView, o: number, n: number) => v.setUint32(o, n, true);
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = enc.encode(f.data);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    u32(lv, 0, 0x04034b50); u16(lv, 4, 20); u16(lv, 6, 0x0800); u16(lv, 8, 0); u16(lv, 10, 0); u16(lv, 12, 0x21);
    u32(lv, 14, crc); u32(lv, 18, data.length); u32(lv, 22, data.length); u16(lv, 26, name.length); u16(lv, 28, 0);
    local.set(name, 30);
    const cen = new Uint8Array(46 + name.length);
    const cv = new DataView(cen.buffer);
    u32(cv, 0, 0x02014b50); u16(cv, 4, 20); u16(cv, 6, 20); u16(cv, 8, 0x0800); u16(cv, 10, 0); u16(cv, 12, 0); u16(cv, 14, 0x21);
    u32(cv, 16, crc); u32(cv, 20, data.length); u32(cv, 24, data.length); u16(cv, 28, name.length);
    u16(cv, 30, 0); u16(cv, 32, 0); u16(cv, 34, 0); u16(cv, 36, 0); u32(cv, 38, 0); u32(cv, 42, offset);
    cen.set(name, 46);
    parts.push(local, data);
    central.push(cen);
    offset += local.length + data.length;
  }
  const cenSize = central.reduce((a, c) => a + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  u32(ev, 0, 0x06054b50); u16(ev, 8, files.length); u16(ev, 10, files.length); u32(ev, 12, cenSize); u32(ev, 16, offset);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let p = 0;
  for (const part of all) { out.set(part, p); p += part.length; }
  return out;
}

// ---- xlsx --------------------------------------------------------------------------------------

const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  // XML 1.0 forbids most control characters.
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

const colName = (i: number) => { let s = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

export function toXlsx(t: ExportTable): Uint8Array {
  const all: Cell[][] = [t.header, ...t.rows];
  const widths = t.header.map((_, c) => Math.min(60, Math.max(8, ...all.map((r) => String(r[c] ?? '').length + 2))));
  const rowsXml = all.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = `${colName(ci)}${ri + 1}`;
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(String(v ?? ''))}</t></is></c>`;
  }).join('')}</row>`).join('');
  const sheetName = xml(t.title.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1');
  return zip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>' },
    { name: 'xl/worksheets/sheet1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rowsXml}</sheetData></worksheet>` },
  ]);
}

// ---- pdf ---------------------------------------------------------------------------------------

/** Text in the standard Helvetica (WinAnsi) range; characters outside it become ASCII look-alikes. */
function winAnsi(s: string): string {
  return s.replace(/[→⟶]/g, '->').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/…/g, '...').replace(/ | /g, ' ')
    .replace(/[^ -~ -ÿ]/g, '?');
}
const pdfText = (s: string) => winAnsi(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

export function toPdf(t: ExportTable): Uint8Array {
  const W = 842, H = 595, M = 32, FS = 7.5, RH = 12, CW = 0.5 * FS; // A4 landscape; rough Helvetica average width
  const cells = t.rows.map((r) => r.map((v) => (typeof v === 'number' ? v.toLocaleString('en-MY') : String(v ?? ''))));
  const lens = t.header.map((h, c) => Math.min(48, Math.max(h.length, ...cells.map((r) => (r[c] ?? '').length), 3)));
  const total = lens.reduce((a, b) => a + b, 0);
  const avail = W - 2 * M;
  const widths = lens.map((l) => (l / total) * avail);
  const fit = (s: string, w: number) => { const n = Math.max(3, Math.floor((w - 4) / CW)); return s.length > n ? `${s.slice(0, n - 3)}...` : s; };
  const top = H - M - 34;
  const perPage = Math.max(1, Math.floor((top - M - 14) / RH) - 1);
  const pages: string[][][] = [];
  for (let i = 0; i < Math.max(1, cells.length); i += perPage) pages.push(cells.slice(i, i + perPage));

  const streams = pages.map((rows, pi) => {
    const out: string[] = [];
    const text = (x: number, y: number, s: string, bold = false, size = FS) => out.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfText(s)}) Tj ET`);
    text(M, H - M - 12, t.title, true, 12);
    text(M, H - M - 25, `KLDX management dashboard · Synthetic data · as at ${AS_OF}`, false, 8);
    let y = top;
    out.push(`0.92 g ${M} ${(y - 3).toFixed(1)} ${avail.toFixed(1)} ${RH} re f 0 g`);
    let x = M;
    t.header.forEach((h, c) => { text(x + 2, y, fit(h, widths[c]), true); x += widths[c]; });
    rows.forEach((r, ri) => {
      y -= RH;
      if (ri % 2 === 1) out.push(`0.97 g ${M} ${(y - 3).toFixed(1)} ${avail.toFixed(1)} ${RH} re f 0 g`);
      x = M;
      r.forEach((v, c) => { text(x + 2, y, fit(v, widths[c])); x += widths[c]; });
    });
    if (!rows.length) text(M + 2, y - RH, 'No rows.');
    text(M, M - 14, `${t.rows.length} rows · page ${pi + 1} of ${pages.length}`, false, 7);
    return out.join('\n');
  });

  const objs: string[] = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const kids: number[] = [];
  streams.forEach((s, i) => {
    const page = 5 + i * 2, content = page + 1;
    kids.push(page);
    objs[page] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`;
    objs[content] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
  });
  objs[2] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  let body = '%PDF-1.4\n%âãÏÓ\n';
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) { offsets[i] = body.length; body += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = body.length;
  body += `xref\n0 ${objs.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Every character is in the Latin-1 range here, so one character = one byte.
  const bytes = new Uint8Array(body.length);
  for (let i = 0; i < body.length; i++) bytes[i] = body.charCodeAt(i) & 0xff;
  return bytes;
}
