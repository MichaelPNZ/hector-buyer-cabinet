import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import type { SeedItem, SeedOrder } from '../shared/types.js';

interface OrderRow {
  number: string;
  payment_status: string;
  processed_count: number;
  total_count: number;
  total_kopecks: number;
  currency: string;
  payer_name: string;
  payer_inn: string;
  payer_kpp: string;
  payer_address: string;
  payer_email: string;
  payer_is_fictional: number;
  payer_note: string;
  invoice_number: string;
  invoice_filename: string;
  invoice_is_training: number;
  invoice_note: string;
  processing_note: string | null;
}

interface ItemRow {
  id: number;
  client_name: string;
  supplier_name: string | null;
  supplier_sku: string | null;
  quantity: number;
  unit: string;
  unit_price_kopecks: number | null;
  line_total_kopecks: number | null;
  shipping_eta: string | null;
  status: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS orders (
    number TEXT PRIMARY KEY,
    payment_status TEXT NOT NULL,
    processed_count INTEGER NOT NULL,
    total_count INTEGER NOT NULL,
    total_kopecks INTEGER NOT NULL,
    currency TEXT NOT NULL,
    payer_name TEXT NOT NULL,
    payer_inn TEXT NOT NULL,
    payer_kpp TEXT NOT NULL,
    payer_address TEXT NOT NULL,
    payer_email TEXT NOT NULL,
    payer_is_fictional INTEGER NOT NULL,
    payer_note TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    invoice_filename TEXT NOT NULL,
    invoice_is_training INTEGER NOT NULL,
    invoice_note TEXT NOT NULL,
    processing_note TEXT
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY,
    order_number TEXT NOT NULL REFERENCES orders(number) ON DELETE CASCADE,
    client_name TEXT NOT NULL,
    supplier_name TEXT,
    supplier_sku TEXT,
    quantity INTEGER NOT NULL,
    unit TEXT NOT NULL,
    unit_price_kopecks INTEGER,
    line_total_kopecks INTEGER,
    shipping_eta TEXT,
    status TEXT NOT NULL CHECK (status IN ('matched', 'pending'))
  );

  CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_number);
`;

function validateSeed(seed: unknown): asserts seed is SeedOrder {
  if (!seed || typeof seed !== 'object') throw new Error('Seed order is not an object');
  const s = seed as Partial<SeedOrder>;
  if (!s.number || !Array.isArray(s.items) || s.items.length === 0) {
    throw new Error('Seed order is missing number or items');
  }
  if (s.items.length !== s.totalCount) {
    throw new Error(`Seed order totalCount (${s.totalCount}) does not match items (${s.items.length})`);
  }
}

export class OrderStore {
  readonly db: DatabaseSync;
  readonly dbPath: string;

  constructor(dbPath: string, seedPath: string) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec(SCHEMA);
    this.seedIfEmpty(seedPath);
  }

  private seedIfEmpty(seedPath: string): void {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM orders').get() as { count: number };
    if (Number(row.count) > 0) return;

    const raw = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as unknown;
    validateSeed(raw);

    const insertOrder = this.db.prepare(`
      INSERT INTO orders (
        number, payment_status, processed_count, total_count, total_kopecks, currency,
        payer_name, payer_inn, payer_kpp, payer_address, payer_email, payer_is_fictional,
        payer_note, invoice_number, invoice_filename, invoice_is_training, invoice_note, processing_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertItem = this.db.prepare(`
      INSERT INTO order_items (
        id, order_number, client_name, supplier_name, supplier_sku, quantity, unit,
        unit_price_kopecks, line_total_kopecks, shipping_eta, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.db.exec('BEGIN');
    try {
      insertOrder.run(
        raw.number,
        raw.paymentStatus,
        raw.processedCount,
        raw.totalCount,
        raw.totalKopecks,
        raw.currency,
        raw.payer.name,
        raw.payer.inn,
        raw.payer.kpp,
        raw.payer.address,
        raw.payer.email,
        raw.payer.isFictional ? 1 : 0,
        raw.payer.note,
        raw.invoice.number,
        raw.invoice.filename,
        raw.invoice.isTraining ? 1 : 0,
        raw.invoice.note,
        raw.processingNote ?? null,
      );

      for (const it of raw.items) {
        insertItem.run(
          it.id,
          raw.number,
          it.clientName,
          it.supplierName,
          it.supplierSku,
          it.quantity,
          it.unit,
          it.unitPriceKopecks,
          it.lineTotalKopecks,
          it.shippingEta,
          it.status,
        );
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  listOrderNumbers(): string[] {
    return (this.db.prepare('SELECT number FROM orders ORDER BY number').all() as Array<{ number: string }>).map(
      (r) => r.number,
    );
  }

  getSeedOrder(number: string): SeedOrder | null {
    const row = this.db.prepare('SELECT * FROM orders WHERE number = ?').get(number) as OrderRow | undefined;
    if (!row) return null;

    const items = (
      this.db
        .prepare('SELECT * FROM order_items WHERE order_number = ? ORDER BY id')
        .all(number) as unknown as ItemRow[]
    ).map(
      (it): SeedItem => ({
        id: it.id,
        clientName: it.client_name,
        supplierName: it.supplier_name,
        supplierSku: it.supplier_sku,
        quantity: it.quantity,
        unit: it.unit,
        unitPriceKopecks: it.unit_price_kopecks,
        lineTotalKopecks: it.line_total_kopecks,
        shippingEta: it.shipping_eta,
        status: it.status === 'matched' ? 'matched' : 'pending',
      }),
    );

    return {
      number: row.number,
      paymentStatus: row.payment_status === 'paid' ? 'paid' : 'unpaid',
      processedCount: row.processed_count,
      totalCount: row.total_count,
      currency: 'RUB',
      totalKopecks: row.total_kopecks,
      payer: {
        name: row.payer_name,
        inn: row.payer_inn,
        kpp: row.payer_kpp,
        address: row.payer_address,
        email: row.payer_email,
        isFictional: row.payer_is_fictional === 1,
        note: row.payer_note,
      },
      invoice: {
        number: row.invoice_number,
        filename: row.invoice_filename,
        isTraining: row.invoice_is_training === 1,
        note: row.invoice_note,
      },
      items,
      processingNote: row.processing_note ?? undefined,
    };
  }

  close(): void {
    this.db.close();
  }
}
