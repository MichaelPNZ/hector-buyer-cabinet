import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { DEMO_ITEM_10 } from '../server/scenarios.js';
import type { SeedItem, SeedOrder } from '../shared/types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const order = JSON.parse(
  fs.readFileSync(path.join(root, 'data/seed/order.json'), 'utf8'),
) as SeedOrder;

function money(kopecks: number): string {
  return (
    (kopecks / 100).toLocaleString('ru-RU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' руб.'
  );
}

function esc(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function variant(count: number, demoStamp: string, note: string) {
  const items: SeedItem[] = order.items.slice(0, count).map((item) =>
    count >= 10 && item.id === 10 ? DEMO_ITEM_10 : item,
  );
  if (count === 10) {
    // В order.json позиция 10 пустая — в демо-счёте берём то же учебное предложение, что и в API.
    const ten = items.find((i) => i.id === 10);
    if (ten) Object.assign(ten, DEMO_ITEM_10);
  }
  const total = items.reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0);
  return { count, items, total, demoStamp, note };
}

function invoiceHtml(v: ReturnType<typeof variant>): string {
  const rows = v.items
    .map(
      (item, index) => `
      <tr>
        <td class="idx">${index + 1}</td>
        <td class="name">${esc(item.supplierName ?? item.clientName)}${
          item.id === 10 && v.count === 10
            ? '<span class="demo-mark">демо-данные</span>'
            : ''
        }</td>
        <td class="num">${item.quantity} ${esc(item.unit)}</td>
        <td class="num">${money(item.unitPriceKopecks ?? 0)}</td>
        <td class="num strong">${money(item.lineTotalKopecks ?? 0)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    width: 210mm; min-height: 297mm; padding: 14mm 14mm 12mm;
    font-family: "Onest", "Helvetica Neue", Arial, sans-serif; color: #18241f;
    font-size: 10pt; line-height: 1.42; display: flex; flex-direction: column;
  }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #123f32; padding-bottom: 6mm; }
  .brand { font-size: 20pt; font-weight: 700; letter-spacing: -0.5pt; }
  .brand-sub { color: #68766f; font-size: 8.5pt; margin-top: 1mm; }
  .doc { text-align: right; }
  .kicker { font-family: "JetBrains Mono", monospace; font-size: 8pt; letter-spacing: 1.4pt; color: #68766f; }
  .doc h1 { font-size: 24pt; line-height: 1.05; margin: 2mm 0 0; letter-spacing: -0.5pt; }
  .doc .sub { color: #3b4a43; margin-top: 1.5mm; }
  .warning { background: #fbedcc; color: #604400; border-radius: 3mm; padding: 2.5mm 4mm; font-family: "JetBrains Mono", monospace; font-size: 7.5pt; letter-spacing: 0.7pt; margin-top: 5mm; }
  .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; margin-top: 5mm; }
  .label { font-family: "JetBrains Mono", monospace; font-size: 7pt; letter-spacing: 1.2pt; color: #68766f; margin-bottom: 1.2mm; }
  .party strong { font-size: 11pt; font-weight: 600; }
  .party div { margin-top: 0.6mm; }
  .note-line { color: #68766f; font-size: 8.5pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 6mm; table-layout: fixed; }
  thead th { font-family: "JetBrains Mono", monospace; font-size: 7pt; letter-spacing: 0.7pt; color: #68766f; text-align: left; font-weight: 500; border-bottom: 1px solid #c5cdc2; padding: 0 2mm 2mm; }
  tbody td { padding: 2.1mm 2mm; border-bottom: 0.25mm solid #dbdfd6; vertical-align: top; font-size: 8.7pt; }
  .idx { width: 8mm; color: #8c9891; font-family: "JetBrains Mono", monospace; font-size: 8pt; }
  .name { width: auto; overflow-wrap: anywhere; }
  th.num, td.num { width: 26mm; text-align: right; font-family: "JetBrains Mono", monospace; font-size: 8.2pt; white-space: nowrap; }
  th.num { font-family: "JetBrains Mono", monospace; }
  th.num:last-child, td.num:last-child { width: 30mm; }
  td.num strong { font-weight: 600; }
  .demo-mark { display: inline-block; margin-left: 2mm; padding: 0.4mm 1.5mm; border-radius: 999px; background: #e9e5da; color: #68766f; font-family: "JetBrains Mono", monospace; font-size: 6.5pt; }
  .total-row { display: flex; justify-content: flex-end; align-items: baseline; gap: 6mm; margin-top: 4mm; }
  .total-label { font-size: 10pt; color: #3b4a43; }
  .total-value { font-size: 19pt; font-weight: 600; letter-spacing: -0.4pt; }
  .vat { text-align: right; color: #8c9891; font-size: 8pt; margin-top: 1.5mm; }
  .info { margin-top: 6mm; background: #f2efe7; border-radius: 3mm; padding: 3mm 4mm; font-size: 8.5pt; color: #3b4a43; }
  .info p { margin: 0; }
  .info p + p { margin-top: 1.2mm; }
  .spacer { flex: 1; }
  .foot { margin-top: 6mm; border-top: 1px solid #dbdfd6; padding-top: 2.5mm; display: flex; justify-content: space-between; color: #8c9891; font-family: "JetBrains Mono", monospace; font-size: 6.8pt; letter-spacing: 0.3pt; }
  .stamp { display: inline-block; border: 0.4mm solid #c58a14; color: #7a5300; border-radius: 2mm; padding: 1.5mm 2.5mm; font-family: "JetBrains Mono", monospace; font-size: 7pt; letter-spacing: 0.6pt; transform: rotate(-2deg); }
</style>
</head>
<body>
  <div class="top">
    <div>
      <div class="brand">Гектор</div>
      <div class="brand-sub">кабинет покупателя · учебный документ</div>
    </div>
    <div class="doc">
      <div class="kicker">УЧЕБНЫЙ СЧЁТ</div>
      <h1>${esc(order.invoice.number)}</h1>
      <div class="sub">Заявка № ${esc(order.number)}</div>
    </div>
  </div>

  <div class="warning">ВЫМЫШЛЕННЫЕ ДАННЫЕ. НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ.</div>

  <div class="parties">
    <div class="party">
      <div class="label">ПОСТАВЩИК</div>
      <strong>ООО «Учебный поставщик»</strong>
      <div class="note-line">вымышленная организация</div>
    </div>
    <div class="party">
      <div class="label">ПЛАТЕЛЬЩИК</div>
      <strong>${esc(order.payer.name)}</strong>
      <div>ИНН ${esc(order.payer.inn)} / КПП ${esc(order.payer.kpp)}</div>
      <div>${esc(order.payer.address)} / ${esc(order.payer.email)}</div>
    </div>
  </div>

  <table>
    <colgroup><col style="width:8mm"><col><col style="width:22mm"><col style="width:26mm"><col style="width:30mm"></colgroup>
    <thead>
      <tr><th>№</th><th>ТОВАР ПОСТАВЩИКА</th><th class="num">КОЛ-ВО</th><th class="num">ЦЕНА</th><th class="num">СУММА</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="total-row">
    <span class="total-label">Итого к оплате:</span>
    <span class="total-value">${money(v.total)}</span>
  </div>
  <div class="vat">Учебная сумма; отдельное начисление НДС не предусмотрено.</div>

  <div class="info">
    <p>${esc(v.note)}</p>
    <p>Банковские реквизиты не указаны: документ учебный. Актуальный статус оплаты — в кабинете покупателя.</p>
  </div>

  <div class="spacer"></div>
  <div class="foot">
    <span>УЧЕБНЫЙ ДОКУМЕНТ / ВЫМЫШЛЕННЫЕ РЕКВИЗИТЫ / НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ</span>
    <span>${esc(v.demoStamp)}</span>
  </div>
</body>
</html>`;
}

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const variants = [
    variant(
      4,
      'ДЕМО-СОСТОЯНИЕ · ПОДОБРАНО 4 ИЗ 10',
      'В счёт включены только 4 подобранные позиции из 10. Позиции, которые ещё ждут подбора, в счёт и итог не входят.',
    ),
    variant(
      10,
      'ДЕМО-СОСТОЯНИЕ · ПОДОБРАНО 10 ИЗ 10',
      'В счёт включены все 10 подобранных позиций. Позиция 10 — учебное демо-предложение DEMO-010, её нет в исходных материалах.',
    ),
  ];

  for (const v of variants) {
    const filename = v.count === 10 ? 'invoice-demo-10.pdf' : 'invoice-demo-4.pdf';
    const outPath = path.join(root, 'data/invoices', filename);
    await page.setContent(invoiceHtml(v), { waitUntil: 'load' });
    await page.pdf({
      path: outPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    console.log(`✓ ${outPath} — ${v.count} поз., итог ${money(v.total)}`);
  }

  await browser.close();
}

await main();
