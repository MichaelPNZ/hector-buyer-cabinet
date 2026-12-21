const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

/** Копейки → «131 786 ₽». Для null — длинное тире. */
export function formatKopecks(kopecks: number | null | undefined): string {
  if (kopecks == null) return '—';
  return `${numberFormat.format(kopecks / 100)}\u00a0₽`;
}

/** Размер файла в десятичных килобайтах: 79 481 → «79 КБ». */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1000) return `${bytes} Б`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} КБ`;
  return `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} МБ`;
}

/** Русская форма множественного числа: plural(2, ['страница','страницы','страниц']) → 'страницы'. */
export function plural(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function pagesLabel(pages: number): string {
  return `${pages} ${plural(pages, ['страница', 'страницы', 'страниц'])}`;
}
