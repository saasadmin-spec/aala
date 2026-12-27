import type { Transaction } from '../schemas/business';

/** Türkçe Excel: ';' ayırıcı, ondalık virgül, UTF-8 BOM. */
const cell = (value: string) => {
  // Hücre formül olarak çalışmasın.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const number = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));

export interface CsvLabels {
  headers: readonly [string, string, string, string, string, string, string, string];
  direction: (d: Transaction['direction']) => string;
  category: (c: Transaction['category']) => string;
}

/** İptal edilmemiş işlemler, tarih sırasıyla. */
export function transactionsCsv(list: readonly Transaction[], labels: CsvLabels): string {
  const rows = list
    .filter((t) => !t.voidedAt)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((t) => [
      t.date,
      cell(labels.direction(t.direction)),
      cell(labels.category(t.category)),
      number(t.amount),
      number(t.liters),
      number(t.feedKg),
      cell(t.counterparty ?? ''),
      cell(t.description ?? ''),
    ]);
  return '\uFEFF' + [labels.headers.map(cell), ...rows].map((r) => r.join(';')).join('\r\n');
}
