import { Check, CornerDownRight } from 'lucide-react';
import type { OrderItemView, OrderView } from '../../../shared/types';
import { formatKopecks } from '../lib/format';

export type PositionFilter = 'all' | 'matched' | 'pending';

const FILTERS: Array<{ id: PositionFilter; label: (view: OrderView) => string }> = [
  { id: 'all', label: (view) => `Все ${view.totals.totalCount}` },
  { id: 'matched', label: (view) => `Подобрано ${view.totals.matchedCount}` },
  { id: 'pending', label: (view) => `Ждут подбора ${view.totals.pendingCount}` },
];

function StatusChip({ status }: { status: OrderItemView['status'] }) {
  if (status === 'matched') {
    return (
      <span className="chip chip--matched">
        <Check size={11} strokeWidth={2.6} aria-hidden="true" />
        Подобрано
      </span>
    );
  }
  return (
    <span className="chip chip--pending">
      <span className="chip-dot" aria-hidden="true" />
      Ожидает подбора
    </span>
  );
}

export function PositionCard({ item, pendingText }: { item: OrderItemView; pendingText: string }) {
  const pending = item.status === 'pending';
  const position = String(item.id).padStart(2, '0');

  return (
    <article
      className={`pos${pending ? ' pos--pending' : ''}`}
      aria-labelledby={`position-${item.id}`}
    >
      <span className="pos-index" aria-hidden="true">
        {position}
      </span>

      <div className="pos-main">
        <div className="pos-top">
          <span className="pos-index pos-index--mobile" aria-hidden="true">
            {position}
          </span>
          <span className="overline">ВАША ПОЗИЦИЯ</span>
          <StatusChip status={item.status} />
          {item.demo ? <span className="chip chip--demo">демо-данные</span> : null}
          <span className="pos-qty-mobile">
            {item.quantity} {item.unit}
          </span>
        </div>

        <h3 className="pos-client" id={`position-${item.id}`}>
          {item.clientName}
        </h3>

        {pending ? (
          <p className="pos-pending-text">{pendingText}</p>
        ) : (
          <div className="pos-supplier">
            <span className="pos-arrow" aria-hidden="true">
              <CornerDownRight size={13} />
            </span>
            <div className="pos-supplier-body">
              <p className="pos-supplier-label">Предложение поставщика</p>
              <p className="pos-supplier-name">{item.supplierName}</p>
              <p className="pos-meta">
                <span className="pos-sku">{item.supplierSku}</span>
                <span aria-hidden="true">·</span>
                <span>срок отгрузки: {item.shippingEta}</span>
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="pos-amounts">
        {pending ? (
          <>
            <span className="pos-total pos-total--pending">
              —<span className="sr-only"> Сумма не определена</span>
            </span>
            <span className="pos-unit pos-unit--pending" aria-hidden="true">сумма не определена</span>
            <span className="pos-unit pos-unit--pending">
              {item.quantity} {item.unit}
            </span>
          </>
        ) : (
          <>
            <span className="pos-total">{formatKopecks(item.lineTotalKopecks)}</span>
            <span className="pos-unit">
              {formatKopecks(item.unitPriceKopecks)} × {item.quantity} {item.unit}
            </span>
          </>
        )}
      </div>
    </article>
  );
}

export function PositionsSection({
  view,
  filter,
  onFilterChange,
}: {
  view: OrderView;
  filter: PositionFilter;
  onFilterChange: (filter: PositionFilter) => void;
}) {
  const visibleItems = view.items.filter((item) => {
    if (filter === 'matched') return item.status === 'matched';
    if (filter === 'pending') return item.status === 'pending';
    return true;
  });

  const countLabel =
    view.totals.matchedCount === view.totals.totalCount
      ? `${view.totals.totalCount} позиций · все подобраны`
      : `${view.totals.totalCount} позиций · ${view.totals.matchedCount} подобрано`;

  const pendingText =
    view.processing.code === 'received'
      ? 'Подбор ещё не начат. В итог не включена — сумма появится после подбора.'
      : 'Ищем товар у поставщика. В итог не включена — сумма появится после подбора.';

  return (
    <>
      <section className="positions-head" id="positions" aria-labelledby="positions-title">
        <div className="positions-head-row">
          <div>
            <p className="eyebrow">СОСТАВ ЗАЯВКИ</p>
            <h2 id="positions-title" className="section-title">
              Позиции заявки
            </h2>
          </div>
          <p className="section-count">{countLabel}</p>
        </div>
        <div className="filters" role="group" aria-label="Фильтр позиций">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                className={`filter-chip${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onFilterChange(f.id)}
              >
                {f.label(view)}
              </button>
            );
          })}
        </div>
      </section>

      <section className="positions-list" aria-label="Список позиций заявки" aria-live="polite">
        {visibleItems.length > 0 ? (
          visibleItems.map((item) => <PositionCard key={item.id} item={item} pendingText={pendingText} />)
        ) : (
          <p className="empty-state">
            {filter === 'pending'
              ? 'Все позиции подобраны — ожидающих подбора нет.'
              : filter === 'matched'
                ? 'Пока ни одна позиция не подобрана.'
                : 'Позиций нет.'}
          </p>
        )}
      </section>
    </>
  );
}
