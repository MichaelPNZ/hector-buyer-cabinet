# Архитектура решения

## Одной картинкой

```
                         Selectel VPS (aurlab), домен kabinet.135-106-181-179.sslip.io
                 ┌────────────────────────────────────────────────────────────────────┐
  браузер ──443──▶ nginx (TLS Let's Encrypt, redirect 80→443)                        │
                 │      └─ proxy_pass ─▶ 127.0.0.1:8137  Fastify 5 (systemd, www-data)│
                 │                          ├─ GET /api/orders/853933[...] → OrderView │
                 │                          ├─ GET /api/orders/853933/invoice → PDF    │
                 │                          ├─ GET /api/health, /api/meta, /api/orders │
                 │                          └─ /*  → dist/web (собранный React SPA)    │
                 │                                   │                              │
                 │            /opt/hector-cabinet/data/cabinet.db  (node:sqlite)       │
                 │            /opt/hector-cabinet/data/seed/order.json (сид)            │
                 │            /opt/hector-cabinet/data/invoices/*.pdf                  │
                 └────────────────────────────────────────────────────────────────────┘
```

Один Node-процесс отдаёт и API, и статику SPA. В dev-режиме Vite (:5173) проксирует `/api` на
Fastify (:8787); в production статику отдаёт Fastify за nginx.

## Компоненты

| Путь | Роль |
|---|---|
| `shared/types.ts` | Типы контракта (`OrderView`, `ProcessingView`, `PaymentView`, `InvoiceView`, `SeedOrder`, …). Ноль зависимостей; импортируется и сервером, и фронтом. |
| `server/scenarios.ts` | **Чистая модель**: `DEMO_ITEM_10`, `DEMO_OPTIONS`, `buildOrderView(seed, scenario, ctx)`, `scenarioItems`, формат дат, `TIMELINE`. Никаких обращений к БД/сети. |
| `server/invoices.ts` | Реестр: какой PDF и какому сценарию; `getInvoiceView()` добавляет `href`, размер, страницы. |
| `server/db.ts` | `OrderStore`: `node:sqlite` (`DatabaseSync`), схема `orders` + `order_items`, идемпотентное сидирование из JSON, чтение заявки. WAL, foreign keys. |
| `server/app.ts` | Сборка Fastify: маршруты `/api/*`, `@fastify/static` для `dist/web`, SPA-fallback, 404 для API, заголовки безопасности, CSP, `Cache-Control: no-store`. |
| `server/index.ts` | Читает env (`PORT`, `HOST`, `DATA_DIR`, `WEB_DIST`), запускает сервер, корректно закрывается по SIGTERM/SIGINT. |
| `web/src/App.tsx` | Загрузка заявки, синхронизация `?scenario=` ↔ `history.pushState` → `popstate`, фильтр позиций, баннер демо-сценария, состояния загрузки/ошибки. |
| `web/src/components/*` | `Header`, `StatusHero` (кольцо прогресса + верхний степпер из 5 шагов с датами и временем + мобильная полоса), `Positions*`, `Sidebar` (итог, счёт, реквизиты), `DemoDialog` (нативный `<dialog>`), `Footer`. |
| `web/src/styles.css` | Дизайн-токены и компоненты, перенесённые из OpenPencil-макета; брейкпоинты 1180/980/720/420. |
| `design/` | Исходник OpenPencil `cabinet.fig` (2 страницы), экспортированные PNG, скрипты-генераторы макета. |
| `scripts/build-invoices.ts` | Генератор демо-PDF `invoice-demo-4.pdf` и `invoice-demo-10.pdf` (HTML → Playwright Chrome `page.pdf()`), исходный `invoice-demo.pdf` не трогает. |
| `tests/` | Vitest (`scenarios.test.ts`, `api.test.ts` — 25 тестов) + Playwright (`e2e/cabinet.spec.ts` — 18 тестов, включая axe-core по всем 7 сценариям и открытому диалогу). |
| `deploy/` | `deploy.sh`, `hector-cabinet.service`, nginx-конфиги (bootstrap http и финальный 443). |

## Данные

### Сидирование

`order.json` из материалов — источник истины. При старте `OrderStore` проверяет `COUNT(*) FROM orders`;
если пусто — одной транзакцией раскладывает заявку в реляционные таблицы. Повторный старт ничего не
дублирует. Файл базы `data/cabinet.db` в `.gitignore`; сид и PDF лежат в репозитории.

```
orders(number PK, payment_status, processed_count, total_count, total_kopecks, currency,
       payer_name, payer_inn, payer_kpp, payer_address, payer_email, payer_is_fictional, payer_note,
       invoice_number, invoice_filename, invoice_is_training, invoice_note, processing_note)

order_items(id PK, order_number FK→orders, client_name, supplier_name, supplier_sku,
            quantity, unit, unit_price_kopecks, line_total_kopecks, shipping_eta,
            status CHECK(status IN ('matched','pending')))
```

Деньги — только целые копейки (`INTEGER`); никаких float. ИНН/КПП — строки (ведущие нули
сохраняются). Поля предложения у `pending` — `NULL`, а не 0: это важная часть модели.

### Почему `base` считается по БД, а демо-сценарии — по модели

- `base` возвращает ровно то, что лежит в БД: 9 matched + 1 pending, 131 786 ₽.
- Остальные сценарии — это **демонстрация интерфейса**, а не изменение данных. `buildOrderView`
  берёт те же 10 строк и применяет детерминированное правило: `received` — 0 matched,
  `processing` — первые 4, `offer_ready+` — все 10 (10-я заменяется на `DEMO_ITEM_10`).
  Итоги пересчитываются из строк. Никаких скрытых мутаций нет, поэтому сценарий можно безопасно
  передать ссылкой и открыть в другом браузере.

## Статусы и переходы

Подробно — [STATUS_MODEL.md](STATUS_MODEL.md). В коде:

- `ProcessingView` несёт `code`, `label`, `heroTitle`, `heroBody`, `nextStep`, `actionRequired`,
  `steps[5]` (у каждого шага — `state` и `detail`: дата, прогресс или `null` для будущего),
  `done`, `total`, `progressText`.
- Степпер: 5 фаз (`received` → `selection` → `offer` → `shipping` → `completed`). Статус обработки
  определяет, какая фаза `current`; предыдущие `done`, следующие `upcoming`.
- У оплаты отдельный `PaymentView` (`not_invoiced | unpaid | paid`, `label`, `tone`);
  она не участвует в степпере.
- История (`history[]`) — учебные события с ISO-временем и подписью на русском; последнее событие
  `current: true`. Время учебное (декабрь 2026), не `Date.now()`. В интерфейсе верхний степпер
  показывает пять шагов (`processing.steps`) с датами и временем; полная лента событий остаётся
  в API.

## Счёт

`server/invoices.ts` — один реестр `VARIANTS: Record<ScenarioId, {file,pages} | null>`.

| Сценарий | Файл | Происхождение |
|---|---|---|
| `received` | — | счёт не сформирован (ни одной подобранной позиции) |
| `processing` | `invoice-demo-4.pdf` | сгенерирован `scripts/build-invoices.ts`: 4 позиции, 54 734 ₽ |
| `base` | `invoice-demo.pdf` | **оригинал из материалов**, 9 позиций, 79 481 байт |
| `offer_ready+` | `invoice-demo-10.pdf` | сгенерирован: 10 позиций (включая `DEMO-010`), 134 146 ₽ |

`GET /api/orders/:number/invoice` проверяет сценарий и заявку, при отсутствии счёта отдаёт
`409 invoice_not_available` (счёт не сформирован) или `503 invoice_unavailable` (файл временно
недоступен — без абсолютных путей в ответе), иначе — поток файла с `Content-Type: application/pdf`,
`Content-Disposition: attachment; filename="…"`, `Content-Length`, `Cache-Control: no-store`.
Ссылка в `OrderView.invoice.href` уже содержит сценарий; кнопка во фронте — обычный `<a download>`.
Карточка счёта показывает охват — число позиций, на которые он выставлен (из `totals`).

Демо-счета генерируются тем же HTML-шаблоном, что и дизайн (Onest + JetBrains Mono, таблица,
итог, пометка «УЧЕБНЫЙ ДОКУМЕНТ»); исходный `invoice-demo.pdf` в репозиторий положен байт-в-байт
как выдан. Суммы и состав строк берутся из `order.json`/`DEMO_ITEM_10`.

## Фронтенд

- Ноль роутера: одна страница `/` + `?scenario=`. `useEffect` по `scenarioParam` делает
  `fetch('/api/orders/853933...')` с `AbortController`; `popstate` синхронизирует состояние.
- Пока происходит переключение сценария, старый экран остаётся с `aria-busy` и лёгкой
  прозрачностью, затем заменяется новым, либо показывается ошибка (с кнопками «Повторить» и
  «Показать исходную заявку» для 4xx).
- Фильтр «Все / Подобрано / Ждут подбора» — локальное состояние; при новом сценарии сбрасывается.
- Доступность: семантика (`header/main/section/article/h1/h2/h3/dl`), `aria-labelledby`,
  `aria-current="step"`, `aria-pressed` на фильтрах и опциях, `<dialog>` c `showModal()` (фокус и
  Esc из коробки), skip-link, фокус-стили, `prefers-reduced-motion`, текстовые подписи у иконок
  (иконки `aria-hidden`).
- Шрифты self-hosted (woff2, `font-display: swap`), без внешних CDN. Это важно для скорости и
  приватности; CSP разрешает только `'self'`.
- Бандл: ~245 KB JS / 24 KB CSS до gzip (76 KB / 5 KB gzip).

## Безопасность (в границах прототипа)

- Никаких пользовательских строк в HTML/DOM не вставляется через `dangerouslySetInnerHTML`;
  React экранирует контент. API отдаёт JSON, не HTML.
- Сценарии и номер заявки валидируются; SQL — только параметризованные запросы через
  prepared statements (`?`), без конкатенации.
- PDF отдаётся только из белого списка `VARIANTS`; путь не собирается из пользовательского ввода.
- CSP `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;
  font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`,
  плюс HSTS и Permissions-Policy на nginx,
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- Systemd sandbox: `www-data`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`,
  `NoNewPrivileges`, `ReadWritePaths` только на data.
- В прототипе нет авторизации — это сознательное ограничение демо. Реальные данные и «чужие
  заявки» показывать нельзя.

## Если развивать в production

Прототип намеренно read-only. Ниже — предлагаемая архитектура, если бы заказчик захотел
полноценный личный кабинет.

### Хранение

- **PostgreSQL** (а не файл/SQLite): таблицы `orders`, `order_items`, `order_events`
  (append-only аудит), `invoices` (версии, номер, PDF-ключ, сумма, состав), `payments`
  (провайдер, external_id, статус, сумма, время), `users`, `customer_organizations`,
  `user_org_memberships`.
- Оптимистическая блокировка (`version`) на `orders`; все переходы — в транзакции с записью
  события в `order_events` (кто, когда, из какого статуса в какой, причина).
- Деньги — integer minor units; суммы позиций и итог пересчитываются из строк, а не хранятся
  единственным полем (или хранятся как материализованный кэш с проверкой).
- Файлы счетов/документов — в объектном хранилище (S3-совместимом), в БД — ключ + метаданные;
  выдача — через подписанные короткоживущие ссылки или прокси-эндпоинт с проверкой прав.

### API и права доступа

- Аутентификация покупателя: magic-link на e-mail / SSO, сессия в HttpOnly+Secure+SameSite
  cookie; отдельная админка для сотрудников (RBAC: `buyer`, `manager`, `admin`).
- Каждый запрос заявки проверяет, что заявка принадлежит организации пользователя
  (row-level policy / обязательный `org_id` в запросе). Никаких публичных номеров заявок как
  единственного секрета; номер не должен быть перебираемым (использовать UUID/короткий
  непубличный токен в письме-ссылке).
- Эндпоинты: `GET /orders` (список своей организации), `GET /orders/:id`,
  `GET /orders/:id/events`, `GET /orders/:id/invoices/:invoiceId` (скачивание),
  `POST /orders` (создание заявки из корзины), `POST /orders/:id/confirm` (согласование
  предложения), отмена — с идемпотентностью (`Idempotency-Key`).
- Смена статусов сотрудником — только через доменный сервис (не прямой PATCH поля), с проверкой
  допустимых переходов и ролей; покупателю доступны только действия-согласования.
- OpenAPI-схема + валидация (Fastify JSON Schema/Zod), единый формат ошибок, rate limit,
  request-id,структурированный audit log.
- Webhook платёжного провайдера: проверка подписи, idempotency по `external_event_id`,
  сопоставление платежа со счётом, только после подтверждения `offer_ready → in_fulfillment`.
- Уведомления: e-mail/Telegram при смене статуса и появлении счёта.

### Счета

- Номер счёта генерирует бухгалтерский сервис (нумерация по организации/году), а не клиент.
  Версия счёта фиксирует состав строк и суммы; при изменении заказа создаётся новая версия, а не
  перезапись PDF.
- PDF рендерится из неизменяемого снапшота данных (шаблон + шрифты + подпись/печать при
  необходимости); в БД хранится hash и версия.
- Счёт доступен только владельцу заявки; скачивание и просмотр пишутся в audit log. Статус
  «оплачен» — только из подтверждённого платёжного события, а не из клиентского запроса.
- Возвраты/корректировки — отдельные документы, связанные с исходным счётом.

### Наблюдаемость и эксплуатация

- Метрики (latency, 5xx, количество заказов по статусам), структурные логи с request-id,
  healthchecks, алерты; бэкапы БД (PITR) и проверка восстановления; миграции (например, Drizzle/
  Prisma/Flyway); staging; CI (typecheck, unit, e2e, миграции) и CD.
- Прототип же осознанно не включает эти вещи: по заданию production-бэкенд не требовался.
