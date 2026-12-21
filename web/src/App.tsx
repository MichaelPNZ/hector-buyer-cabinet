import { useCallback, useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import type { ApiError, OrderView, ScenarioId } from '../../shared/types';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { StatusHero } from './components/StatusHero';
import { PositionsSection, type PositionFilter } from './components/Positions';
import { InvoiceCard, RequisitesCard, TotalCard } from './components/Sidebar';
import { DemoDialog } from './components/DemoDialog';

const ORDER_NUMBER = '853933';

class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'RequestError';
    this.status = status;
  }
}

type Phase =
  | { kind: 'loading' }
  | { kind: 'ready'; view: OrderView }
  | { kind: 'error'; message: string; status: number | null };

function readScenarioParam(): string | null {
  const raw = new URLSearchParams(window.location.search).get('scenario');
  return raw && raw.length > 0 ? raw : null;
}

function isOrderView(value: unknown): value is OrderView {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  const processing = v.processing as Record<string, unknown> | undefined;
  const totals = v.totals as Record<string, unknown> | undefined;
  const demo = v.demo as Record<string, unknown> | undefined;
  return (
    typeof v.number === 'string' &&
    Array.isArray(v.items) &&
    typeof v.payment === 'object' &&
    v.payment !== null &&
    !!processing &&
    typeof processing.label === 'string' &&
    Array.isArray(processing.steps) &&
    !!totals &&
    typeof totals.totalKopecks === 'number' &&
    !!demo &&
    Array.isArray(demo.options)
  );
}

async function fetchOrder(scenario: string | null, signal: AbortSignal): Promise<OrderView> {
  const query = scenario ? `?scenario=${encodeURIComponent(scenario)}` : '';
  let response: Response;
  try {
    response = await fetch(`/api/orders/${ORDER_NUMBER}${query}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new RequestError('Сервер недоступен. Проверьте подключение и попробуйте ещё раз.', 0);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const apiError = body && typeof body === 'object' ? (body as ApiError) : null;
    const message =
      apiError && typeof apiError.message === 'string'
        ? apiError.message
        : `Сервер ответил статусом ${response.status}.`;
    throw new RequestError(message, response.status);
  }

  if (!isOrderView(body)) {
    throw new RequestError(
      'Сервер вернул неожиданный ответ. Попробуйте обновить страницу или повторить запрос.',
      response.status,
    );
  }

  return body;
}

function TitleBlock({ view }: { view: OrderView }) {
  return (
    <section className="title-block" aria-labelledby="order-title">
      <div>
        <p className="eyebrow">КАБИНЕТ ПОКУПАТЕЛЯ / ЗАЯВКА</p>
        <h1 className="page-title" id="order-title">
          Заявка № {view.number}
        </h1>
        <p className="title-meta">
          <span>{view.buyer.name}</span>
          <span className="meta-dot" aria-hidden="true" />
          <span>Получена {view.createdAtLabel}</span>
        </p>
      </div>
      <div className="title-side">
        <p className="title-updated">Обновлено {view.updatedAtLabel}</p>
        <p className="title-invoice">
          {view.invoice ? `Счёт ${view.invoice.number} · учебный` : 'Счёт ещё не выставлен'}
        </p>
      </div>
    </section>
  );
}

function DemoBanner({ view, onReset }: { view: OrderView; onReset: () => void }) {
  const option = view.demo.options.find((item) => item.id === view.demo.current);
  return (
    <div className="demo-banner" role="status" aria-live="polite">
      <FlaskConical size={16} aria-hidden="true" />
      <span className="demo-banner-text">
        Демо-сценарий: <strong>{option?.label}</strong>
        {option ? ` — ${option.sublabel}` : null}
      </span>
      <button type="button" className="link-button" onClick={onReset}>
        Показать исходную заявку
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="state-card" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>Загружаем заявку…</p>
    </div>
  );
}

function ErrorState({
  message,
  status,
  onRetry,
  onReset,
}: {
  message: string;
  status: number | null;
  onRetry: () => void;
  onReset: () => void;
}) {
  return (
    <div className="state-card state-card--error" role="alert">
      <p className="eyebrow">ОШИБКА ЗАГРУЗКИ</p>
      <h1 className="state-title">Не удалось показать заявку</h1>
      <p>{message}</p>
      <div className="state-actions">
        <button type="button" className="button button--primary" onClick={onRetry}>
          Повторить
        </button>
        {status !== null && status >= 400 && status < 500 ? (
          <button type="button" className="button button--ghost" onClick={onReset}>
            Показать исходную заявку
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default function App() {
  const [scenarioParam, setScenarioParam] = useState<string | null>(() => readScenarioParam());
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [reloadTick, setReloadTick] = useState(0);
  const [filter, setFilter] = useState<PositionFilter>('all');
  const [demoOpen, setDemoOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const onPopState = () => setScenarioParam(readScenarioParam());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let alive = true;
    setRefreshing(true);

    fetchOrder(scenarioParam, controller.signal)
      .then((view) => {
        if (!alive) return;
        setPhase({ kind: 'ready', view });
        setFilter('all');
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setPhase({
          kind: 'error',
          message: error instanceof Error ? error.message : 'Не удалось загрузить заявку.',
          status: error instanceof RequestError ? error.status : null,
        });
      })
      .finally(() => {
        if (alive) setRefreshing(false);
      });

    return () => {
      alive = false;
      controller.abort();
    };
  }, [scenarioParam, reloadTick]);

  useEffect(() => {
    document.title =
      phase.kind === 'ready'
        ? `Заявка № ${phase.view.number} · ${phase.view.processing.label} — Гектор`
        : 'Кабинет покупателя — Гектор';
  }, [phase]);

  const selectScenario = useCallback((scenario: ScenarioId) => {
    const url = new URL(window.location.href);
    if (scenario === 'base') {
      url.searchParams.delete('scenario');
    } else {
      url.searchParams.set('scenario', scenario);
    }
    window.history.pushState({ scenario }, '', url);
    setDemoOpen(false);
    setScenarioParam(scenario === 'base' ? null : scenario);
  }, []);

  const view = phase.kind === 'ready' ? phase.view : null;

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>
      <Header onOpenDemo={() => setDemoOpen(true)} demoActive={view ? !view.demo.isDefault : false} />

      <main id="main-content" className="container main">
        {phase.kind === 'loading' ? <LoadingState /> : null}
        {phase.kind === 'error' ? (
          <ErrorState
            message={phase.message}
            status={phase.status}
            onRetry={() => setReloadTick((tick) => tick + 1)}
            onReset={() => selectScenario('base')}
          />
        ) : null}

        {phase.kind === 'ready' ? (
          <>
            {!phase.view.demo.isDefault ? (
              <DemoBanner view={phase.view} onReset={() => selectScenario('base')} />
            ) : null}
            <TitleBlock view={phase.view} />
            <StatusHero view={phase.view} />

            <div className={`layout${refreshing ? ' is-refreshing' : ''}`} aria-busy={refreshing}>
              {/* side-col идёт в DOM раньше main-col: на ≤1180 порядок
                  (итог → счёт → позиции → реквизиты) совпадает с порядком Tab. */}
              <aside className="side-col" aria-label="Итог, счёт и реквизиты" tabIndex={0}>
                <TotalCard view={phase.view} />
                <InvoiceCard view={phase.view} />
                <RequisitesCard view={phase.view} />
              </aside>
              <div className="main-col">
                <PositionsSection view={phase.view} filter={filter} onFilterChange={setFilter} />
              </div>
            </div>
          </>
        ) : null}
      </main>

      <Footer />

      {phase.kind === 'ready' ? (
        <DemoDialog
          open={demoOpen}
          view={phase.view}
          onClose={() => setDemoOpen(false)}
          onSelect={selectScenario}
        />
      ) : null}
    </div>
  );
}
