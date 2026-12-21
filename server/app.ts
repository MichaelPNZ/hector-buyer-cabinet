import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs';
import path from 'node:path';
import { OrderStore } from './db.js';
import { buildOrderView, DEMO_OPTIONS } from './scenarios.js';
import { getInvoiceView, invoiceFilePath } from './invoices.js';
import {
  isScenarioId,
  SCENARIO_IDS,
  type ApiError,
  type MetaResponse,
  type ScenarioId,
} from '../shared/types.js';

export const SERVICE_VERSION = '1.0.0';

export interface AppOptions {
  dataDir: string;
  /** Каталог собранного веб-клиента. Если null — сервер работает только как API. */
  webDist?: string | null;
  logger?: boolean;
}

type OrderParams = { Params: { number: string }; Querystring: { scenario?: string } };

function isApiUrl(url: string): boolean {
  const pathOnly = url.split('?')[0];
  return pathOnly === '/api' || pathOnly.startsWith('/api/');
}

function fail(reply: FastifyReply, status: number, body: ApiError) {
  return reply.code(status).send(body);
}

/**
 * Разбирает ?scenario=. По умолчанию — base (исходные данные материалов).
 * Неизвестный сценарий — это 400 с перечнем допустимых, а не тихий откат.
 */
function readScenario(
  raw: string | undefined,
): { ok: true; scenario: ScenarioId } | { ok: false; reply: ApiError } {
  if (raw === undefined || raw === '') return { ok: true, scenario: 'base' };
  if (!isScenarioId(raw)) {
    return {
      ok: false,
      reply: {
        error: 'unknown_scenario',
        message: `Неизвестный демо-сценарий «${raw.length > 40 ? `${raw.slice(0, 40)}…` : raw}».`,
        allowed: [...SCENARIO_IDS],
      },
    };
  }
  return { ok: true, scenario: raw };
}

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const dataDir = path.resolve(opts.dataDir);
  const store = new OrderStore(path.join(dataDir, 'cabinet.db'), path.join(dataDir, 'seed', 'order.json'));

  const webDist = opts.webDist ? path.resolve(opts.webDist) : null;
  const indexHtmlPath = webDist ? path.join(webDist, 'index.html') : null;
  const hasWeb = Boolean(indexHtmlPath && fs.existsSync(indexHtmlPath));

  const app = Fastify({
    logger: opts.logger
      ? { level: process.env.LOG_LEVEL ?? 'info' }
      : false,
    bodyLimit: 64 * 1024,
  });

  app.addHook('onClose', async () => {
    store.close();
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('X-Frame-Options', 'DENY');
    reply.header(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
    );
    if (isApiUrl(request.url)) reply.header('Cache-Control', 'no-store');
    return payload;
  });

  app.get('/api/health', async () => {
    const invoiceDir = path.join(dataDir, 'invoices');
    let invoiceFiles: string[] = [];
    try {
      invoiceFiles = fs.readdirSync(invoiceDir).filter((f) => f.endsWith('.pdf')).sort();
    } catch {
      invoiceFiles = [];
    }
    return {
      ok: true,
      service: 'hector-buyer-cabinet',
      version: SERVICE_VERSION,
      now: new Date().toISOString(),
      orders: store.listOrderNumbers().length,
      scenarios: SCENARIO_IDS.length,
      invoiceFiles,
    };
  });

  app.get('/api/meta', async (): Promise<MetaResponse> => ({
    name: 'hector-buyer-cabinet',
    version: SERVICE_VERSION,
    scenarios: DEMO_OPTIONS,
    references: {
      processing: [
        { code: 'received', label: 'Заявка получена', meaning: 'Заявка поступила, подбор ещё не начат.' },
        { code: 'processing', label: 'Подбираем товары', meaning: 'Идёт подбор товаров поставщиков; часть позиций может быть уже подобрана.' },
        { code: 'offer_ready', label: 'Предложение готово', meaning: 'Все позиции подобраны, счёт сформирован — нужно действие покупателя.' },
        { code: 'in_fulfillment', label: 'Отгружаем', meaning: 'Оплата получена, заказ собирают и передают в доставку.' },
        { code: 'shipped', label: 'Отгружено', meaning: 'Заказ передан в доставку.' },
        { code: 'completed', label: 'Завершена', meaning: 'Заказ доставлен, заявка закрыта.' },
      ],
      payment: [
        { code: 'not_invoiced', label: 'Счёт ещё не выставлен' },
        { code: 'unpaid', label: 'Счёт не оплачен / ожидает оплаты' },
        { code: 'paid', label: 'Оплачен' },
      ],
    },
    demoDataNotes: [
      'В демо-сценариях «10 из 10» позиция 10 получает учебное предложение DEMO-010: 590 ₽ × 4 шт. = 2 360 ₽. Итог — 134 146 ₽.',
      'Демо-счёт на 4 и 10 позиций сгенерирован для прототипа; исходный invoice-demo.pdf — из материалов задания.',
      'Сценарии не меняют данные в БД: они вычисляются на чтении по параметру ?scenario=.',
    ],
  }));

  app.get('/api/orders', async () => ({
    orders: store.listOrderNumbers().map((number) => {
      const seed = store.getSeedOrder(number);
      if (!seed) return { number };
      const view = buildOrderView(seed, 'base', {
        invoice: getInvoiceView(seed, dataDir, 'base'),
      });
      return {
        number,
        processingLabel: view.processing.label,
        paymentLabel: view.payment.label,
        totalKopecks: view.totals.totalKopecks,
        matchedCount: view.totals.matchedCount,
        totalCount: view.totals.totalCount,
        updatedAtLabel: view.updatedAtLabel,
      };
    }),
  }));

  app.get<OrderParams>('/api/orders/:number', async (request, reply) => {
    const parsed = readScenario(request.query.scenario);
    if (!parsed.ok) return fail(reply, 400, parsed.reply);

    const seed = store.getSeedOrder(request.params.number);
    if (!seed) {
      return fail(reply, 404, { error: 'order_not_found', message: 'Заявка не найдена. Проверьте номер.' });
    }

    const invoice = getInvoiceView(seed, dataDir, parsed.scenario);
    return buildOrderView(seed, parsed.scenario, {
      invoice,
      invoiceUnavailable: invoice === null && parsed.scenario !== 'received',
    });
  });

  app.get<OrderParams>('/api/orders/:number/invoice', async (request, reply) => {
    const parsed = readScenario(request.query.scenario);
    if (!parsed.ok) return fail(reply, 400, parsed.reply);

    const seed = store.getSeedOrder(request.params.number);
    if (!seed) {
      return fail(reply, 404, { error: 'order_not_found', message: 'Заявка не найдена. Проверьте номер.' });
    }

    const scenario = parsed.scenario;
    const filePath = invoiceFilePath(dataDir, scenario);
    if (!filePath) {
      return fail(reply, 409, {
        error: 'invoice_not_available',
        message: 'Счёт ещё не сформирован: в этом состоянии ни одна позиция не подобрана.',
        allowed: [...SCENARIO_IDS],
        current: scenario,
      });
    }
    if (!fs.existsSync(filePath)) {
      return fail(reply, 503, {
        error: 'invoice_unavailable',
        message: 'Файл счёта временно недоступен. Попробуйте позже или обратитесь к администратору демо.',
      });
    }
    const view = getInvoiceView(seed, dataDir, scenario);
    if (!view) {
      return fail(reply, 503, {
        error: 'invoice_unavailable',
        message: 'Файл счёта временно недоступен. Попробуйте позже или обратитесь к администратору демо.',
      });
    }

    const stat = fs.statSync(filePath);
    reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Length', String(stat.size))
      .header('Content-Disposition', `attachment; filename="${view.fileName}"`)
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff');
    return reply.send(fs.createReadStream(filePath));
  });

  if (hasWeb) {
    await app.register(fastifyStatic, {
      root: webDist!,
      prefix: '/',
      index: ['index.html'],
      wildcard: false,
      cacheControl: true,
      maxAge: 0,
    });
  }

  app.setNotFoundHandler((request, reply) => {
    if (isApiUrl(request.url)) {
      return reply.code(404).send({ error: 'not_found', message: 'Маршрут API не найден.' });
    }
    if (hasWeb && indexHtmlPath) {
      // SPA-fallback: любой не-API путь отдаёт index.html.
      return reply.code(200).type('text/html; charset=utf-8').send(fs.readFileSync(indexHtmlPath));
    }
    return reply.code(404).type('text/plain; charset=utf-8').send('Not found');
  });

  return app;
}
