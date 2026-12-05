export interface ParsedCsvRow {
  cols: string[];
  lineNumber: number;
}

export function parseImportRows(text: string): ParsedCsvRow[] {
  const lines = text.split(/\r?\n/);
  const rows: ParsedCsvRow[] = [];

  lines.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    if (/^(id|proc|trab|proceso|trabajo)/i.test(trimmed)) return;
    const cols = trimmed.split(/[,;\t\s]+/).filter(Boolean);
    if (cols.length) {
      rows.push({ cols, lineNumber: idx + 1 });
    }
  });

  return rows;
}

export function downloadCsv(filename: string, lines: string[]): void {
  // Include UTF-8 BOM so Excel displays Spanish accents cleanly
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
