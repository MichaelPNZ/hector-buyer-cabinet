import { CircleAlert, CircleCheck, Download, FileText } from 'lucide-react';
import type { OrderView } from '../../../shared/types';
import { formatBytes, formatKopecks, pagesLabel } from '../lib/format';

function NoteIcon({ tone }: { tone: 'warning' | 'success' | 'neutral' }) {
  if (tone === 'success') return <CircleCheck size={17} aria-hidden="true" />;
  return <CircleAlert size={17} aria-hidden="true" />;
}

export function TotalCard({ view }: { view: OrderView }) {
  const { totals } = view;
  const hasAmount = totals.matchedCount > 0;
  const paid = view.payment.code === 'paid';
  const final = totals.isFinal;
  const noteTone = totals.note.tone;
  const amountText = hasAmount ? formatKopecks(totals.totalKopecks) : '—';
  const heading = final ? (paid ? 'ИТОГ ПО ЗАЯВКЕ' : 'ИТОГ К ОПЛАТЕ') : 'ПРЕДВАРИТЕЛЬНЫЙ ИТОГ';

  return (
    <section
      className="card total-card"
      aria-label={`Итог по заявке: ${hasAmount ? amountText : 'пока не рассчитан'}`}
    >
      <p className="eyebrow">{heading}</p>
      <p className="total-amount" id="total-title">
        {amountText}
      </p>
      <p className="total-caption">{totals.matchedCount === 0 ? 'Позиции ещё не оценены' : totals.caption}</p>

      <div className={`note note--${noteTone}`}>
        <NoteIcon tone={noteTone} />
        <p>{totals.note.text}</p>
      </div>
    </section>
  );
}

export function InvoiceCard({ view }: { view: OrderView }) {
  const { invoice, payment } = view;
  const unavailable = view.invoiceUnavailable;

  if (!invoice) {
    return (
      <section className="card invoice-card invoice-card--empty" id="invoice" aria-labelledby="invoice-title">
        <div className="card-head">
          <div>
            <p className="eyebrow">СЧЁТ НА ОПЛАТУ</p>
            <h2 className="card-title" id="invoice-title">
              {unavailable ? 'Счёт временно недоступен' : 'Счёт ещё не сформирован'}
            </h2>
          </div>
          <span className="icon-tile" aria-hidden="true">
            <FileText size={22} />
          </span>
        </div>
        <p className="invoice-empty-text">
          {unavailable
            ? 'Файл счёта временно недоступен. Попробуйте позже.'
            : 'Появится после подбора первых позиций.'}
        </p>
        <div className="payment-row">
          <span className="payment-label">Оплата</span>
          <span className={`badge badge--${payment.tone}`}>{payment.label}</span>
        </div>
      </section>
    );
  }

  return (
    <section className="card invoice-card" id="invoice" aria-labelledby="invoice-title">
      <div className="card-head">
        <div>
          <p className="eyebrow">СЧЁТ НА ОПЛАТУ</p>
          <h2 className="card-title" id="invoice-title">
            {invoice.label}
          </h2>
        </div>
        <span className="icon-tile" aria-hidden="true">
          <FileText size={22} />
        </span>
      </div>

      <p className="invoice-meta">
        PDF · {pagesLabel(invoice.pages)} · {formatBytes(invoice.sizeBytes)} · на{' '}
        {view.totals.matchedCount} из {view.totals.totalCount} позиций
      </p>

      <a className="button button--primary button--block" href={invoice.href} download={invoice.fileName}>
        <Download size={17} aria-hidden="true" />
        Скачать счёт PDF
      </a>

      <div className="payment-row">
        <span className="payment-label">Оплата</span>
        <span className={`badge badge--${payment.tone}`}>{payment.label}</span>
      </div>
    </section>
  );
}

export function RequisitesCard({ view }: { view: OrderView }) {
  const { buyer } = view;

  return (
    <section className="card requisites-card" id="requisites" aria-labelledby="requisites-title">
      <h2 className="card-title" id="requisites-title">
        Покупатель и плательщик
      </h2>
      <p className="buyer-name">{buyer.name}</p>

      <dl className="requisites">
        <div className="req-field">
          <dt>ИНН</dt>
          <dd className="mono">{buyer.inn}</dd>
        </div>
        <div className="req-field">
          <dt>КПП</dt>
          <dd className="mono">{buyer.kpp}</dd>
        </div>
        <div className="req-field req-field--wide">
          <dt>АДРЕС</dt>
          <dd>{buyer.address}</dd>
        </div>
        <div className="req-field req-field--wide">
          <dt>EMAIL</dt>
          <dd>{buyer.email}</dd>
        </div>
      </dl>
    </section>
  );
}
