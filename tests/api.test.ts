import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../server/app.js';
import { SCENARIO_IDS, type ApiError, type MetaResponse, type OrderView } from '../shared/types.js';

const root = path.resolve(import.meta.dirname, '..');
let dataDir: string;
let app: FastifyInstance;

beforeAll(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hector-cabinet-api-'));
  fs.cpSync(path.join(root, 'data'), dataDir, {
    recursive: true,
    filter: (src) => !path.basename(src).startsWith('cabinet.db'),
  });
  app = await buildApp({ dataDir, webDist: null, logger: false });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('GET /api/health, /api/meta', () => {
  it('health отвечает и показывает наличие всех PDF', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.ok).toBe(true);
    expect(body.orders).toBe(1);
    expect(body.scenarios).toBe(7);
    expect(body.invoiceFiles).toEqual([
      'invoice-demo-10.pdf',
      'invoice-demo-4.pdf',
      'invoice-demo.pdf',
    ]);
  });

  it('meta описывает все сценарии и статусы', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/meta' });
    expect(res.statusCode).toBe(200);
    const meta = res.json() as MetaResponse;
    expect(meta.scenarios.map((s) => s.id)).toEqual([...SCENARIO_IDS]);
    expect(meta.references.processing).toHaveLength(6);
    expect(meta.references.payment).toHaveLength(3);
    expect(meta.demoDataNotes.join(' ')).toContain('DEMO-010');
  });
});

describe('GET /api/orders/:number', () => {
  it('по умолчанию возвращает исходную заявку', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/853933' });
    expect(res.statusCode).toBe(200);
    const view = res.json() as OrderView;
    expect(view.number).toBe('853933');
    expect(view.demo.current).toBe('base');
    expect(view.processing.code).toBe('processing');
    expect(view.totals.totalKopecks).toBe(13_178_600);
    expect(view.invoice?.fileName).toBe('invoice-demo.pdf');
    expect(view.items).toHaveLength(10);
    expect(view.items[9].status).toBe('pending');
  });

  it('отдаёт каждый сценарий с согласованными итогами', async () => {
    for (const scenario of SCENARIO_IDS) {
      const res = await app.inject({ method: 'GET', url: `/api/orders/853933?scenario=${scenario}` });
      expect(res.statusCode).toBe(200);
      const view = res.json() as OrderView;
      expect(view.demo.current).toBe(scenario);
      const sum = view.items
        .filter((i) => i.status === 'matched')
        .reduce((acc, i) => acc + (i.lineTotalKopecks ?? 0), 0);
      expect(view.totals.totalKopecks).toBe(sum);
      expect(view.processing.done).toBe(view.totals.matchedCount);
    }
  });

  it('неизвестный сценарий → 400 + список допустимых', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/853933?scenario=nope' });
    expect(res.statusCode).toBe(400);
    const body = res.json() as ApiError;
    expect(body.error).toBe('unknown_scenario');
    expect(body.allowed).toEqual([...SCENARIO_IDS]);
  });

  it('неизвестная заявка → 404', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/000000' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('order_not_found');
  });

  it('список заявок отдаёт краткую сводку', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.orders).toHaveLength(1);
    expect(body.orders[0].number).toBe('853933');
    expect(body.orders[0].totalKopecks).toBe(13_178_600);
  });
});

describe('GET /api/orders/:number/invoice', () => {
  it('base → исходный invoice-demo.pdf', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?scenario=base' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('invoice-demo.pdf');
    expect(res.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');
    expect(res.rawPayload.length).toBe(79_481);
  });

  it('processing → счёт на 4 позиции, offer_ready → счёт на 10', async () => {
    const four = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?scenario=processing' });
    expect(four.statusCode).toBe(200);
    expect(four.headers['content-disposition']).toContain('invoice-demo-4.pdf');
    expect(four.rawPayload.subarray(0, 5).toString()).toBe('%PDF-');

    const ten = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?scenario=offer_ready' });
    expect(ten.statusCode).toBe(200);
    expect(ten.headers['content-disposition']).toContain('invoice-demo-10.pdf');
    expect(ten.rawPayload.length).toBeGreaterThan(100_000);
  });

  it('received → 409: счёт ещё не сформирован', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?scenario=received' });
    expect(res.statusCode).toBe(409);
    const body = res.json() as ApiError;
    expect(body.error).toBe('invoice_not_available');
  });

  it('отсутствующий файл счёта не ломает экран и не раскрывает путь', async () => {
    const file = path.join(dataDir, 'invoices', 'invoice-demo-4.pdf');
    const backup = `${file}.bak`;
    fs.renameSync(file, backup);
    try {
      const res = await app.inject({ method: 'GET', url: '/api/orders/853933?scenario=processing' });
      expect(res.statusCode).toBe(200);
      const view = res.json() as OrderView;
      expect(view.invoice).toBeNull();
      expect(view.invoiceUnavailable).toBe(true);

      const inv = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?scenario=processing' });
      expect(inv.statusCode).toBe(503);
      expect(inv.json().error).toBe('invoice_unavailable');
      expect(inv.body).not.toContain(dataDir);
      expect(inv.body).not.toContain('invoice-demo-4');
    } finally {
      fs.renameSync(backup, file);
    }
  });

  it('неизвестный сценарий и заявка дают 400 и 404', async () => {
    const bad = await app.inject({ method: 'GET', url: '/api/orders/853933/invoice?scenario=nope' });
    expect(bad.statusCode).toBe(400);
    const missing = await app.inject({ method: 'GET', url: '/api/orders/000/invoice' });
    expect(missing.statusCode).toBe(404);
  });
});

describe('защита и служебные ответы', () => {
  it('неизвестный API-маршрут → JSON 404', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/unknown' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe('not_found');
  });

  it('API-ответы не кэшируются и имеют защитные заголовки', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/orders/853933' });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });
});
