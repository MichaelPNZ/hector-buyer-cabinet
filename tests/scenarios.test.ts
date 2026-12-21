import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildOrderView, DEMO_ITEM_10, DEMO_OPTIONS, scenarioItems, TIMELINE } from '../server/scenarios.js';
import { SCENARIO_IDS, type OrderView, type ScenarioId, type SeedOrder } from '../shared/types.js';

const root = path.resolve(import.meta.dirname, '..');
const seed = JSON.parse(
  fs.readFileSync(path.join(root, 'data/seed/order.json'), 'utf8'),
) as SeedOrder;

function view(scenario: ScenarioId): OrderView {
  return buildOrderView(seed, scenario, { invoice: null });
}

describe('исходные данные и расчёты', () => {
  it('исходная заявка: 10 позиций, 9 matched, 1 pending, итог 131 786 ₽', () => {
    const v = view('base');
    expect(v.number).toBe('853933');
    expect(v.items).toHaveLength(10);
    expect(v.items.filter((i) => i.status === 'matched')).toHaveLength(9);
    expect(v.items.filter((i) => i.status === 'pending')).toHaveLength(1);
    expect(v.items[9].id).toBe(10);
    expect(v.items[9].status).toBe('pending');
    expect(v.items[9].unitPriceKopecks).toBeNull();
    expect(v.totals.totalKopecks).toBe(13_178_600);
    expect(v.totals.matchedCount).toBe(9);
    expect(v.totals.pendingCount).toBe(1);
    expect(v.totals.isFinal).toBe(false);
  });

  it('суммы строк сходятся с количеством × цену, а итог — с суммой строк', () => {
    for (const scenario of SCENARIO_IDS) {
      const v = view(scenario);
      for (const item of v.items) {
        if (item.status === 'matched') {
          expect(item.unitPriceKopecks).not.toBeNull();
          expect(item.lineTotalKopecks).toBe((item.unitPriceKopecks ?? 0) * item.quantity);
        } else {
          expect(item.unitPriceKopecks).toBeNull();
          expect(item.lineTotalKopecks).toBeNull();
        }
      }
      const sum = v.items
        .filter((i) => i.status === 'matched')
        .reduce((acc, i) => acc + (i.lineTotalKopecks ?? 0), 0);
      expect(v.totals.totalKopecks).toBe(sum);
    }
  });

  it('позиция 10 не выглядит бесплатной: у pending пустые цена, сумма и поставщик', () => {
    const pending = view('base').items[9];
    expect(pending).toMatchObject({
      status: 'pending',
      supplierName: null,
      supplierSku: null,
      unitPriceKopecks: null,
      lineTotalKopecks: null,
      shippingEta: null,
    });
    expect(view('base').totals.totalKopecks).toBe(13_178_600);
  });
});

describe('сценарии и итоги', () => {
  it('итоги по сценариям', () => {
    expect(view('received').totals.totalKopecks).toBe(0);
    expect(view('processing').totals.totalKopecks).toBe(5_473_400);
    expect(view('base').totals.totalKopecks).toBe(13_178_600);
    expect(view('offer_ready').totals.totalKopecks).toBe(13_414_600);
    expect(view('in_fulfillment').totals.totalKopecks).toBe(13_414_600);
    expect(view('shipped').totals.totalKopecks).toBe(13_414_600);
    expect(view('completed').totals.totalKopecks).toBe(13_414_600);
  });

  it('меняется число подобранных позиций и флаг итога', () => {
    expect(view('received').processing.done).toBe(0);
    expect(view('processing').processing.done).toBe(4);
    expect(view('base').processing.done).toBe(9);
    expect(view('offer_ready').processing.done).toBe(10);
    expect(view('offer_ready').totals.isFinal).toBe(true);
    expect(view('in_fulfillment').totals.isFinal).toBe(true);
  });

  it('позиция 10 появляется только в сценариях «10 из 10» и помечена как демо', () => {
    for (const scenario of ['offer_ready', 'in_fulfillment', 'shipped', 'completed'] as ScenarioId[]) {
      const item = view(scenario).items[9];
      expect(item.status).toBe('matched');
      expect(item.demo).toBe(true);
      expect(item.supplierSku).toBe(DEMO_ITEM_10.supplierSku);
      expect(item.lineTotalKopecks).toBe(236_000);
    }
    for (const scenario of ['received', 'processing', 'base'] as ScenarioId[]) {
      expect(view(scenario).items[9].status).toBe('pending');
      expect(view(scenario).items[9].demo).toBe(false);
    }
    for (const scenario of SCENARIO_IDS) {
      for (const item of view(scenario).items.slice(0, 9)) expect(item.demo).toBe(false);
    }
  });

  it('оплата — отдельная ось от обработки', () => {
    const base = view('base');
    expect(base.processing.code).toBe('processing');
    expect(base.payment.code).toBe('unpaid');

    const offer = view('offer_ready');
    expect(offer.processing.code).toBe('offer_ready');
    expect(offer.payment.code).toBe('unpaid');
    expect(offer.payment.label).toBe('Ожидает оплаты');
    expect(offer.processing.actionRequired).toBe(true);

    const paid = view('in_fulfillment');
    expect(paid.processing.code).toBe('in_fulfillment');
    expect(paid.payment.code).toBe('paid');

    expect(view('received').payment.code).toBe('not_invoiced');
    for (const scenario of ['received', 'processing', 'base', 'in_fulfillment', 'shipped', 'completed'] as ScenarioId[]) {
      expect(view(scenario).processing.actionRequired).toBe(false);
    }
  });

  it('шаги обработки: ровно один текущий, пройденные — done, будущие — upcoming', () => {
    const expectedCurrent: Record<ScenarioId, number> = {
      received: 0,
      processing: 1,
      base: 1,
      offer_ready: 2,
      in_fulfillment: 3,
      shipped: 3,
      completed: 5,
    };
    for (const scenario of SCENARIO_IDS) {
      const steps = view(scenario).processing.steps;
      expect(steps).toHaveLength(5);
      const currentIndex = expectedCurrent[scenario];
      const expectedStates =
        currentIndex === 5
          ? ['done', 'done', 'done', 'done', 'done']
          : Array.from({ length: 5 }, (_, i) =>
              i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming',
            );
      expect(steps.map((s) => s.state)).toEqual(expectedStates);
      for (const [index, step] of steps.entries()) {
        if (index <= currentIndex) expect(step.detail, `${scenario}: шаг ${index + 1}`).toBeTruthy();
        else expect(step.detail, `${scenario}: шаг ${index + 1}`).toBeNull();
      }
    }
    expect(view('base').processing.steps[0].detail).toBe('19.12, 09:15');
    expect(view('base').processing.steps[1].detail).toBe('20.12, 10:40');
    expect(view('offer_ready').processing.steps[2].detail).toContain('21.12, 12:05');
    expect(view('shipped').processing.steps[3].detail).toBe('21.12, 14:10');
    expect(view('completed').processing.steps[4].detail).toBe('21.12, 14:55');
  });

  it('история: последнее событие — текущее, даты идут по возрастанию', () => {
    for (const scenario of SCENARIO_IDS) {
      const h = view(scenario).history;
      expect(h.length).toBeGreaterThan(0);
      expect(h.filter((e) => e.current)).toHaveLength(1);
      expect(h[h.length - 1].current).toBe(true);
      for (let i = 1; i < h.length; i++) {
        expect(new Date(h[i].iso).getTime()).toBeGreaterThan(new Date(h[i - 1].iso).getTime());
      }
    }
    expect(view('base').history[0].iso).toBe(TIMELINE.received);
    expect(view('completed').history.at(-1)?.title).toContain('заявка завершена');
  });

  it('демо-меню содержит все семь сценариев и исходный выбран по умолчанию', () => {
    expect(DEMO_OPTIONS.map((o) => o.id)).toEqual([...SCENARIO_IDS]);
    expect(view('base').demo.isDefault).toBe(true);
    expect(view('offer_ready').demo.isDefault).toBe(false);
    expect(view('offer_ready').demo.options).toHaveLength(7);
  });

  it('api-подписи: реквизиты и учебный поставщик из материалов', () => {
    const v = view('base');
    expect(v.buyer.name).toBe('ООО Учебный покупатель');
    expect(v.buyer.inn).toBe('0000000000');
    expect(v.buyer.kpp).toBe('000000000');
    expect(v.buyer.email).toBe('buyer@example.com');
    expect(v.buyer.address).toBe('Учебный адрес, дом 0');
    expect(v.supplierName).toContain('Учебный поставщик');
    expect(v.totals.note.text).toContain('может измениться');
  });
});
