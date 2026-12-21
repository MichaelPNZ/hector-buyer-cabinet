import fs from 'node:fs';
import path from 'node:path';
import type { InvoiceView, ScenarioId, SeedOrder } from '../shared/types.js';

interface InvoiceVariant {
  file: string;
  pages: number;
}

/**
 * Какой PDF отдаём в каждом сценарии.
 *  - received: подобрано 0 позиций — счёт ещё не сформирован;
 *  - processing: демо-счёт на 4 подобранные позиции;
 *  - base: исходный invoice-demo.pdf из материалов (9 позиций);
 *  - offer_ready и далее: демо-счёт на 10 позиций.
 * В исходных данных счёт уже есть, поэтому base им пользуется, хотя подбор ещё не завершён.
 */
const VARIANTS: Record<ScenarioId, InvoiceVariant | null> = {
  received: null,
  processing: { file: 'invoice-demo-4.pdf', pages: 1 },
  base: { file: 'invoice-demo.pdf', pages: 1 },
  offer_ready: { file: 'invoice-demo-10.pdf', pages: 1 },
  in_fulfillment: { file: 'invoice-demo-10.pdf', pages: 1 },
  shipped: { file: 'invoice-demo-10.pdf', pages: 1 },
  completed: { file: 'invoice-demo-10.pdf', pages: 1 },
};

export function invoiceFilePath(dataDir: string, scenario: ScenarioId): string | null {
  const variant = VARIANTS[scenario];
  if (!variant) return null;
  return path.join(dataDir, 'invoices', variant.file);
}

export function getInvoiceView(
  seed: SeedOrder,
  dataDir: string,
  scenario: ScenarioId,
): InvoiceView | null {
  const variant = VARIANTS[scenario];
  const filePath = invoiceFilePath(dataDir, scenario);
  if (!variant || !filePath) return null;
  let sizeBytes = 0;
  try {
    sizeBytes = fs.statSync(filePath).size;
  } catch {
    // Файл потерян/не долит: не роняем API и не отдаём покупателю путь на сервере.
    return null;
  }
  return {
    number: seed.invoice.number,
    href: `/api/orders/${encodeURIComponent(seed.number)}/invoice?scenario=${scenario}`,
    fileName: variant.file,
    sizeBytes,
    pages: variant.pages,
    label: `Счёт ${seed.invoice.number}`,
  };
}
