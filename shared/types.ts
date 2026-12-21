/** Типы контракта API кабинета покупателя. Используются сервером и веб-клиентом. */

export type ScenarioId =
  | 'received'
  | 'processing'
  | 'base'
  | 'offer_ready'
  | 'in_fulfillment'
  | 'shipped'
  | 'completed';

export const SCENARIO_IDS: readonly ScenarioId[] = [
  'received',
  'processing',
  'base',
  'offer_ready',
  'in_fulfillment',
  'shipped',
  'completed',
];

export function isScenarioId(value: unknown): value is ScenarioId {
  return typeof value === 'string' && (SCENARIO_IDS as readonly string[]).includes(value);
}

/** Статус обработки заявки. Оплата в эту цепочку не входит. */
export type ProcessingCode =
  | 'received'
  | 'processing'
  | 'offer_ready'
  | 'in_fulfillment'
  | 'shipped'
  | 'completed';

export type PaymentCode = 'not_invoiced' | 'unpaid' | 'paid';
export type Tone = 'neutral' | 'warning' | 'success';
export type StepState = 'done' | 'current' | 'upcoming';

export interface StepView {
  key: string;
  label: string;
  state: StepState;
  /** Дата и время пройденного/текущего шага; null — шаг ещё впереди. */
  detail: string | null;
}

export interface ProcessingView {
  code: ProcessingCode;
  /** Короткое название статуса для бейджей и истории. */
  label: string;
  /** Крупный заголовок карточки статуса. */
  heroTitle: string;
  heroBody: string;
  nextStep: string;
  /** Нужно ли действие покупателя прямо сейчас. */
  actionRequired: boolean;
  steps: StepView[];
  done: number;
  total: number;
  /** «9 из 10 подобрано» */
  progressText: string;
}

export interface PaymentView {
  code: PaymentCode;
  label: string;
  tone: Tone;
}

export interface Buyer {
  name: string;
  inn: string;
  kpp: string;
  address: string;
  email: string;
}

export interface OrderItemView {
  id: number;
  clientName: string;
  quantity: number;
  unit: string;
  status: 'matched' | 'pending';
  supplierName: string | null;
  supplierSku: string | null;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  /** true у позиции 10 в демо-сценариях её добавляет демо-режим, а не материалы задания. */
  demo: boolean;
}

export interface TotalsView {
  totalKopecks: number;
  matchedCount: number;
  pendingCount: number;
  totalCount: number;
  isFinal: boolean;
  caption: string;
  note: { tone: Tone; text: string };
}

export interface InvoiceView {
  number: string;
  href: string;
  fileName: string;
  sizeBytes: number;
  pages: number;
  label: string;
}

export interface HistoryEventView {
  code: string;
  title: string;
  dateLabel: string;
  iso: string;
  current: boolean;
}

export interface DemoOptionView {
  id: ScenarioId;
  label: string;
  sublabel: string;
}

export interface DemoView {
  current: ScenarioId;
  isDefault: boolean;
  options: DemoOptionView[];
}

export interface OrderView {
  number: string;
  createdAtLabel: string;
  updatedAtLabel: string;
  buyer: Buyer;
  supplierName: string;
  processing: ProcessingView;
  payment: PaymentView;
  items: OrderItemView[];
  totals: TotalsView;
  invoice: InvoiceView | null;
  /** true, если счёт должен быть, но файл на сервере недоступен (не раскрываем путь). */
  invoiceUnavailable: boolean;
  history: HistoryEventView[];
  demo: DemoView;
  notices: string[];
}

export interface MetaResponse {
  name: string;
  version: string;
  scenarios: DemoOptionView[];
  references: {
    processing: Array<{ code: ProcessingCode; label: string; meaning: string }>;
    payment: Array<{ code: PaymentCode; label: string }>;
  };
  demoDataNotes: string[];
}

export interface ApiError {
  error: string;
  message: string;
  allowed?: string[];
  current?: string;
}

/* ------------------------------------------------------------------ */
/* Исходные данные из материалов задания                              */
/* ------------------------------------------------------------------ */

export interface SeedItem {
  id: number;
  clientName: string;
  supplierName: string | null;
  supplierSku: string | null;
  quantity: number;
  unit: string;
  unitPriceKopecks: number | null;
  lineTotalKopecks: number | null;
  shippingEta: string | null;
  status: 'matched' | 'pending';
}

export interface SeedOrder {
  number: string;
  paymentStatus: 'paid' | 'unpaid';
  processedCount: number;
  totalCount: number;
  currency: 'RUB';
  totalKopecks: number;
  payer: {
    name: string;
    inn: string;
    kpp: string;
    address: string;
    email: string;
    isFictional: boolean;
    note: string;
  };
  invoice: {
    number: string;
    filename: string;
    isTraining: boolean;
    note: string;
  };
  items: SeedItem[];
  processingNote?: string;
}
