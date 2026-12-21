import type {
  DemoOptionView,
  HistoryEventView,
  OrderItemView,
  OrderView,
  PaymentView,
  ProcessingCode,
  ProcessingView,
  ScenarioId,
  SeedItem,
  SeedOrder,
  StepView,
  Tone,
  TotalsView,
  InvoiceView,
} from '../shared/types.js';

/**
 * Учебное предложение для позиции 10 из демо-сценариев «10 из 10».
 * В материалах задания у неё нет supplierName/SKU/цены — эти числа придуманы
 * только для демонстрации перехода в следующие статусы.
 */
export const DEMO_ITEM_10: SeedItem = {
  id: 10,
  clientName: 'Тройник DN160/110 45°',
  supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°',
  supplierSku: 'DEMO-010',
  quantity: 4,
  unit: 'шт.',
  unitPriceKopecks: 59000,
  lineTotalKopecks: 236000,
  shippingEta: '2-3 рабочих дня после оплаты',
  status: 'matched',
};

export const DEMO_OPTIONS: DemoOptionView[] = [
  { id: 'received', label: 'Заявка получена', sublabel: '0 из 10 подобрано' },
  { id: 'processing', label: 'Подбираем товары', sublabel: '4 из 10 подобрано · в работе' },
  { id: 'base', label: 'Подбираем товары', sublabel: '9 из 10 подобрано · исходные данные' },
  { id: 'offer_ready', label: 'Предложение готово', sublabel: '10 из 10 · ждём оплату' },
  { id: 'in_fulfillment', label: 'Отгружаем', sublabel: '10 из 10 · оплачено' },
  { id: 'shipped', label: 'Отгружено', sublabel: '10 из 10 · оплачено' },
  { id: 'completed', label: 'Завершена', sublabel: '10 из 10 · оплачено' },
];

const MONTHS = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function dateParts(iso: string) {
  const parts = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    day: get('day'),
    month: Number(get('month')),
    year: get('year'),
    hour: get('hour'),
    minute: get('minute'),
  };
}

export function formatDateLong(iso: string): string {
  const p = dateParts(iso);
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}, ${p.hour}:${p.minute}`;
}

export function formatDateShort(iso: string): string {
  const p = dateParts(iso);
  return `${p.day.padStart(2, '0')}.${String(p.month).padStart(2, '0')}.${p.year}, ${p.hour}:${p.minute}`;
}

/** Компактная дата для списка шагов: «21.12, 12:05». Год есть в шапке заявки. */
export function formatStepDate(iso: string): string {
  const p = dateParts(iso);
  return `${p.day.padStart(2, '0')}.${String(p.month).padStart(2, '0')}, ${p.hour}:${p.minute}`;
}

export function formatDateOnly(iso: string): string {
  const p = dateParts(iso);
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/** Метки времени учебного сценария (МСК, декабрь 2026). */
export const TIMELINE = {
  received: '2026-12-19T09:15:00+03:00',
  started: '2026-12-20T10:40:00+03:00',
  matched4: '2026-12-21T10:05:00+03:00',
  matched9: '2026-12-21T11:20:00+03:00',
  matched10: '2026-12-21T12:05:00+03:00',
  paid: '2026-12-21T12:30:00+03:00',
  shipped: '2026-12-21T14:10:00+03:00',
  completed: '2026-12-21T14:55:00+03:00',
} as const;

/**
 * Дата и время шага для верхнего степпера.
 * У пройденных и текущего шага — момент события; у будущих — null (в UI «Впереди»).
 */
function buildStepDetails(): Record<ScenarioId, Array<string | null>> {
  const received = formatStepDate(TIMELINE.received);
  const selection = formatStepDate(TIMELINE.started);
  const offer = formatStepDate(TIMELINE.matched10);
  const paid = formatStepDate(TIMELINE.paid);
  const shipped = formatStepDate(TIMELINE.shipped);
  const completed = formatStepDate(TIMELINE.completed);

  return {
    received: [received, null, null, null, null],
    processing: [received, selection, null, null, null],
    base: [received, selection, null, null, null],
    offer_ready: [received, selection, offer, null, null],
    in_fulfillment: [received, selection, offer, paid, null],
    shipped: [received, selection, offer, shipped, null],
    completed: [received, selection, offer, shipped, completed],
  };
}

const STEP_DETAILS = buildStepDetails();

type TimelineCode = keyof typeof TIMELINE;

interface EventSeed {
  code: string;
  title: string;
  at: TimelineCode;
}

const BASE_EVENTS: EventSeed[] = [
  { code: 'received', title: 'Заявка получена', at: 'received' },
  { code: 'processing_started', title: 'Начат подбор товаров', at: 'started' },
];

const EVENTS_BY_SCENARIO: Record<ScenarioId, EventSeed[]> = {
  received: [BASE_EVENTS[0]],
  processing: [
    ...BASE_EVENTS,
    { code: 'positions_matched_4', title: 'Подобрано 4 из 10 позиций', at: 'matched4' },
  ],
  base: [...BASE_EVENTS, { code: 'positions_matched_9', title: 'Подобрано 9 из 10 позиций', at: 'matched9' }],
  offer_ready: [
    ...BASE_EVENTS,
    { code: 'positions_matched_9', title: 'Подобрано 9 из 10 позиций', at: 'matched9' },
    { code: 'positions_matched_10', title: 'Все 10 позиций подобраны', at: 'matched10' },
  ],
  in_fulfillment: [
    ...BASE_EVENTS,
    { code: 'positions_matched_9', title: 'Подобрано 9 из 10 позиций', at: 'matched9' },
    { code: 'positions_matched_10', title: 'Все 10 позиций подобраны', at: 'matched10' },
    { code: 'payment_received', title: 'Оплата получена, заказ передан в отгрузку', at: 'paid' },
  ],
  shipped: [
    ...BASE_EVENTS,
    { code: 'positions_matched_9', title: 'Подобрано 9 из 10 позиций', at: 'matched9' },
    { code: 'positions_matched_10', title: 'Все 10 позиций подобраны', at: 'matched10' },
    { code: 'payment_received', title: 'Оплата получена, заказ передан в отгрузку', at: 'paid' },
    { code: 'shipped', title: 'Заказ отгружен', at: 'shipped' },
  ],
  completed: [
    ...BASE_EVENTS,
    { code: 'positions_matched_9', title: 'Подобрано 9 из 10 позиций', at: 'matched9' },
    { code: 'positions_matched_10', title: 'Все 10 позиций подобраны', at: 'matched10' },
    { code: 'payment_received', title: 'Оплата получена, заказ передан в отгрузку', at: 'paid' },
    { code: 'shipped', title: 'Заказ отгружен', at: 'shipped' },
    { code: 'completed', title: 'Заказ получен, заявка завершена', at: 'completed' },
  ],
};

const STEP_KEYS = ['received', 'selection', 'offer', 'shipping', 'completed'] as const;
const STEP_LABELS = ['Заявка получена', 'Подбираем товары', 'Предложение и счёт', 'Отгрузка', 'Завершена'];

type StepPhase = 'received' | 'processing' | 'offer_ready' | 'in_fulfillment' | 'shipped' | 'completed';

/** На каком шаге находится покупатель в каждом статусе обработки. */
const CURRENT_STEP: Record<StepPhase, number> = {
  received: 0,
  processing: 1,
  offer_ready: 2,
  in_fulfillment: 3,
  shipped: 3,
  completed: 5,
};

function buildSteps(phase: StepPhase, scenario: ScenarioId): StepView[] {
  const current = CURRENT_STEP[phase];
  return STEP_KEYS.map((key, index) => ({
    key,
    label: STEP_LABELS[index],
    state: index < current ? 'done' : index === current ? 'current' : 'upcoming',
    detail: index <= current ? STEP_DETAILS[scenario][index] : null,
  }));
}

interface StatusCopy {
  code: ProcessingCode;
  label: string;
  heroTitle: string;
  heroBody: string;
  nextStep: string;
  actionRequired: boolean;
  phase: StepPhase;
}

/** Тексты статусов. Числа в heroBody подставляются отдельно для сценарных состояний. */
const COPY: Record<ScenarioId, StatusCopy> = {
  received: {
    code: 'received',
    label: 'Заявка получена',
    heroTitle: 'Заявка получена',
    heroBody: 'Заявка поступила. От вас ничего не требуется.',
    nextStep: 'Что дальше: проверим состав и начнём подбор товаров.',
    actionRequired: false,
    phase: 'received',
  },
  processing: {
    code: 'processing',
    label: 'Подбираем товары',
    heroTitle: 'Подбираем товары',
    heroBody: '4 из 10 позиций подобраны. От вас ничего не требуется.',
    nextStep: 'Что дальше: продолжим подбор и пришлём предложение и счёт.',
    actionRequired: false,
    phase: 'processing',
  },
  base: {
    code: 'processing',
    label: 'Подбираем товары',
    heroTitle: 'Подбираем товары',
    heroBody:
      '9 из 10 позиций подобраны. Ищем товар для последней — «Тройник DN160/110 45°», 4 шт. От вас ничего не требуется.',
    nextStep: 'Что дальше: когда подберём товар, пришлём предложение и счёт.',
    actionRequired: false,
    phase: 'processing',
  },
  offer_ready: {
    code: 'offer_ready',
    label: 'Предложение готово',
    heroTitle: 'Предложение готово',
    heroBody: 'Все 10 позиций подобраны. Проверьте состав и цены.',
    nextStep: 'Что дальше: оплатите счёт — после оплаты начнём отгрузку.',
    actionRequired: true,
    phase: 'offer_ready',
  },
  in_fulfillment: {
    code: 'in_fulfillment',
    label: 'Отгружаем',
    heroTitle: 'Отгружаем',
    heroBody:
      'Оплата получена. Собираем заказ и передаём его в доставку. От вас ничего не требуется.',
    nextStep: 'Что дальше: передадим заказ в доставку — статус станет «Отгружено».',
    actionRequired: false,
    phase: 'in_fulfillment',
  },
  shipped: {
    code: 'shipped',
    label: 'Отгружено',
    heroTitle: 'Отгружено',
    heroBody: 'Заказ передан в доставку. От вас ничего не требуется.',
    nextStep: 'Что дальше: ожидайте доставку — после получения заявка завершится.',
    actionRequired: false,
    phase: 'shipped',
  },
  completed: {
    code: 'completed',
    label: 'Завершена',
    heroTitle: 'Заявка завершена',
    heroBody: 'Заказ доставлен.',
    nextStep: '',
    actionRequired: false,
    phase: 'completed',
  },
};

function countsFor(scenario: ScenarioId): { matched: number; total: number } {
  switch (scenario) {
    case 'received':
      return { matched: 0, total: 10 };
    case 'processing':
      return { matched: 4, total: 10 };
    case 'base':
      return { matched: 9, total: 10 };
    default:
      return { matched: 10, total: 10 };
  }
}

function toPending(source: SeedItem): OrderItemView {
  return {
    id: source.id,
    clientName: source.clientName,
    quantity: source.quantity,
    unit: source.unit,
    status: 'pending',
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    demo: false,
  };
}

function toMatched(source: SeedItem, demo: boolean): OrderItemView {
  return {
    id: source.id,
    clientName: source.clientName,
    quantity: source.quantity,
    unit: source.unit,
    status: 'matched',
    supplierName: source.supplierName,
    supplierSku: source.supplierSku,
    unitPriceKopecks: source.unitPriceKopecks,
    lineTotalKopecks: source.lineTotalKopecks,
    shippingEta: source.shippingEta,
    demo,
  };
}

export function scenarioItems(seed: SeedOrder, scenario: ScenarioId): OrderItemView[] {
  const { matched: matchedCount } = countsFor(scenario);

  if (scenario === 'base') {
    // Исходные данные задания без изменений: 9 matched + 1 pending.
    return seed.items.map((it) => (it.status === 'matched' ? toMatched(it, false) : toPending(it)));
  }

  if (scenario === 'received') {
    return seed.items.map(toPending);
  }

  return seed.items.map((it, index) => {
    if (index >= matchedCount) return toPending(it);
    if (it.id === 10) return toMatched(DEMO_ITEM_10, true);
    return toMatched(it, false);
  });
}

const PAYMENT: Record<ScenarioId, PaymentView> = {
  received: {
    code: 'not_invoiced',
    label: 'Счёт ещё не выставлен',
    tone: 'neutral',
  },
  processing: {
    code: 'unpaid',
    label: 'Счёт не оплачен',
    tone: 'warning',
  },
  base: {
    code: 'unpaid',
    label: 'Счёт не оплачен',
    tone: 'warning',
  },
  offer_ready: {
    code: 'unpaid',
    label: 'Ожидает оплаты',
    tone: 'warning',
  },
  in_fulfillment: {
    code: 'paid',
    label: 'Оплачен',
    tone: 'success',
  },
  shipped: {
    code: 'paid',
    label: 'Оплачен',
    tone: 'success',
  },
  completed: {
    code: 'paid',
    label: 'Оплачен',
    tone: 'success',
  },
};

const TOTALS_COPY: Record<
  ScenarioId,
  { caption: string; note: { tone: Tone; text: string } }
> = {
  received: {
    caption: 'Позиции ещё не оценены',
    note: { tone: 'neutral', text: 'Итог появится, когда мы подберём первые позиции.' },
  },
  processing: {
    caption: 'За 4 подобранные позиции из 10',
    note: { tone: 'warning', text: 'Ещё 6 позиций ждут подбора. Итог может измениться.' },
  },
  base: {
    caption: 'За 9 подобранных позиций из 10',
    note: {
      tone: 'warning',
      text: 'Ещё 1 позиция ждёт подбора. Итог может измениться.',
    },
  },
  offer_ready: {
    caption: 'За 10 подобранных позиций из 10',
    note: { tone: 'success', text: 'Все позиции подобраны — итог окончательный.' },
  },
  in_fulfillment: {
    caption: 'За 10 подобранных позиций из 10',
    note: { tone: 'success', text: 'Все позиции подобраны — итог окончательный.' },
  },
  shipped: {
    caption: 'За 10 подобранных позиций из 10',
    note: { tone: 'success', text: 'Все позиции подобраны — итог окончательный.' },
  },
  completed: {
    caption: 'За 10 подобранных позиций из 10',
    note: { tone: 'success', text: 'Все позиции подобраны — итог окончательный.' },
  },
};

export interface BuildViewContext {
  /** Метаданные счёта для сценария; null — счёт ещё не сформирован. */
  invoice: InvoiceView | null;
  /** Счёт должен быть, но файл недоступен. */
  invoiceUnavailable?: boolean;
}

export function buildOrderView(
  seed: SeedOrder,
  scenario: ScenarioId,
  context: BuildViewContext,
): OrderView {
  const items = scenarioItems(seed, scenario);
  const matched = items.filter((i) => i.status === 'matched');
  const pending = items.filter((i) => i.status === 'pending');
  const totalKopecks = matched.reduce((sum, i) => sum + (i.lineTotalKopecks ?? 0), 0);
  const copy = COPY[scenario];
  const steps = buildSteps(copy.phase, scenario);
  const events = EVENTS_BY_SCENARIO[scenario];

  const history: HistoryEventView[] = events.map((e, index) => ({
    code: e.code,
    title: e.title,
    dateLabel: formatDateLong(TIMELINE[e.at]),
    iso: TIMELINE[e.at],
    current: index === events.length - 1,
  }));

  const lastIso = TIMELINE[events[events.length - 1].at];
  const totals: TotalsView = {
    totalKopecks,
    matchedCount: matched.length,
    pendingCount: pending.length,
    totalCount: items.length,
    isFinal: pending.length === 0 && matched.length > 0,
    caption: TOTALS_COPY[scenario].caption,
    note: TOTALS_COPY[scenario].note,
  };

  const processing: ProcessingView = {
    code: copy.code,
    label: copy.label,
    heroTitle: copy.heroTitle,
    heroBody: copy.heroBody,
    nextStep: copy.nextStep,
    actionRequired: copy.actionRequired,
    steps,
    done: matched.length,
    total: items.length,
    progressText: `${matched.length} из ${items.length} подобрано`,
  };

  return {
    number: seed.number,
    createdAtLabel: formatDateOnly(TIMELINE.received),
    updatedAtLabel: formatDateShort(lastIso),
    buyer: {
      name: seed.payer.name,
      inn: seed.payer.inn,
      kpp: seed.payer.kpp,
      address: seed.payer.address,
      email: seed.payer.email,
    },
    supplierName: 'ООО «Учебный поставщик»',
    processing,
    payment: PAYMENT[scenario],
    items,
    totals,
    invoice: context.invoice,
    invoiceUnavailable: Boolean(context.invoiceUnavailable),
    history,
    demo: {
      current: scenario,
      isDefault: scenario === 'base',
      options: DEMO_OPTIONS,
    },
    notices: scenario === 'base' ? [] : ['Демо-сценарий: данные отличаются от исходной заявки.'],
  };
}
