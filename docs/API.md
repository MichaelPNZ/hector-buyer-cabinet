# HTTP API кабинета покупателя

Базовый адрес демо: `https://kabinet.135-106-181-179.sslip.io`.

API отдаёт Fastify (`server/app.ts`). Все ответы JSON, кроме скачивания PDF. На `/api/*`
выставляются `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` и CSP.

## Параметр `scenario`

Почти все эндпоинты заявки принимают `?scenario=<id>`:

`received` · `processing` · `base` · `offer_ready` · `in_fulfillment` · `shipped` · `completed`

- без параметра — `base` (исходные данные материалов);
- неизвестное значение — `400 unknown_scenario` со списком `allowed`;
- сценарий ничего не меняет в БД: представление вычисляется на чтении.

## `GET /api/health`

Проверка живости и состава файлов.

```json
{
  "ok": true,
  "service": "hector-buyer-cabinet",
  "version": "1.0.0",
  "now": "2026-12-21T13:08:56.761Z",
  "orders": 1,
  "scenarios": 7,
  "invoiceFiles": ["invoice-demo-10.pdf", "invoice-demo-4.pdf", "invoice-demo.pdf"]
}
```

## `GET /api/meta`

Справочник для клиентов и проверяющих: 7 демо-сценариев, 6 статусов обработки с пояснениями,
3 состояния оплаты, примечания о демо-данных (`DEMO-010`, 134 146 ₽, счета на 4 и 10 позиций).

## `GET /api/orders`

Краткий список заявок (в прототипе одна).

```json
{
  "orders": [
    {
      "number": "853933",
      "processingLabel": "Подбираем товары",
      "paymentLabel": "Счёт не оплачен",
      "totalKopecks": 13178600,
      "matchedCount": 9,
      "totalCount": 10,
      "updatedAtLabel": "21.12.2026, 11:20"
    }
  ]
}
```

## `GET /api/orders/:number?scenario=…`

Главный эндпоинт — представление заявки для экрана покупателя. Пример:

```bash
curl 'https://kabinet.135-106-181-179.sslip.io/api/orders/853933'
curl 'https://kabinet.135-106-181-179.sslip.io/api/orders/853933?scenario=offer_ready'
```

Форма ответа (`OrderView`, `shared/types.ts`):

| Поле | Что содержит |
|---|---|
| `number` | `"853933"` |
| `createdAtLabel`, `updatedAtLabel` | подписи дат учебного сценария: «19 декабря 2026», «21.12.2026, 11:20» |
| `buyer` | `{ name, inn, kpp, address, email }` плательщика из `order.json` |
| `supplierName` | «ООО „Учебный поставщик“» (учебный) |
| `processing` | `{ code, label, heroTitle, heroBody, nextStep, actionRequired, steps[], done, total, progressText }`; `nextStep` — пустая строка, если следующего шага нет; `steps[i] = { key, label, state: "done" \| "current" \| "upcoming", detail }`, где `detail` — дата и время этапа (`"19.12, 09:15"`) или `null` для будущего |
| `payment` | `{ code: "not_invoiced" \| "unpaid" \| "paid", label, tone: "neutral" \| "warning" \| "success" }` |
| `items[]` | `{ id, clientName, quantity, unit, status: "matched" \| "pending", supplierName, supplierSku, unitPriceKopecks, lineTotalKopecks, shippingEta, demo }`; у `pending` все поля предложения `null`; `demo: true` — демо-позиция 10 |
| `totals` | `{ totalKopecks, matchedCount, pendingCount, totalCount, isFinal, caption, note: { tone, text } }` |
| `invoice` | `null` или `{ number, href, fileName, sizeBytes, pages, label }` |
| `invoiceUnavailable` | `true`, если счёт должен существовать, но файл на сервере недоступен; UI покажет «Счёт временно недоступен» без путей |
| `history[]` | `{ code, title, dateLabel, iso, current }` — хронология событий учебного сценария |
| `demo` | `{ current, isDefault, options: [{ id, label, sublabel }] }` — для диалога «Демо-режим» |
| `notices[]` | предупреждения (непусто у демо-сценариев) |

Исходная заявка (`base`) даёт:

```
processing.code = "processing", done = 9, total = 10
payment.code = "unpaid", label = "Счёт не оплачен"
totals.totalKopecks = 13178600
invoice.fileName = "invoice-demo.pdf", invoice.href = "/api/orders/853933/invoice?scenario=base"
items[9].status = "pending", supplierName = null, unitPriceKopecks = null
```

`offer_ready` даёт `done = 10`, `actionRequired = true`, `payment.label = "Ожидает оплаты"`,
`totals.totalKopecks = 13414600`, `invoice.fileName = "invoice-demo-10.pdf"`.

Ошибки:

| HTTP | `error` | Когда |
|---|---|---|
| 400 | `unknown_scenario` | `scenario` не из списка; в ответе есть `allowed: string[]` |
| 404 | `order_not_found` | нет заявки с таким `:number` |
| 404 | `not_found` | неизвестный `/api/*` маршрут |

```json
{"error":"unknown_scenario","message":"Неизвестный демо-сценарий «nope».","allowed":["received","processing","base","offer_ready","in_fulfillment","shipped","completed"]}
```

## `GET /api/orders/:number/invoice?scenario=…`

Скачивание PDF. Успех — `200`, `Content-Type: application/pdf`,
`Content-Disposition: attachment; filename="<fileName>"`, тело — PDF (`%PDF-…`).

| Сценарий | Файл | Примечание |
|---|---|---|
| `received` | — | `409 invoice_not_available`: счёт ещё не сформирован (ни одна позиция не подобрана) |
| любой, кроме `received` | — | `503 invoice_unavailable`, если файл счёта отсутствует на диске (сообщение без пути; экран заявки не падает) |
| `processing` | `invoice-demo-4.pdf` | демо-счёт на 4 подобранные позиции, 54 734 ₽ |
| `base` | `invoice-demo.pdf` | **исходный** PDF из материалов, 9 позиций, 79 481 байт |
| `offer_ready`, `in_fulfillment`, `shipped`, `completed` | `invoice-demo-10.pdf` | демо-счёт на 10 позиций, 134 146 ₽ |

```json
// 409
{"error":"invoice_not_available","message":"Счёт ещё не сформирован: в этом состоянии ни одна позиция не подобрана.","allowed":["…"],"current":"received"}
```

## Интеграция из фронтенда

- `web/src/App.tsx` читает `?scenario=` из `location.search` и вызывает
  `GET /api/orders/853933?scenario=…`; `AbortController` отменяет устаревший запрос.
- Переключение сценария — `history.pushState` (работает кнопка «Назад»), затем новый запрос.
- Кнопка счёта — обычный `<a href={invoice.href} download={invoice.fileName}>`, поэтому скачивание
  работает без JS-обработчиков и проверено Playwright (событие `download`).
- Демо-режим закрывает диалог после выбора; баннер над заголовком напоминает, что показан
  демо-сценарий, и предлагает вернуться к исходной заявке.

## Что не реализовано (намеренно)

Нет `POST/PATCH` для смены статуса, оплаты или создания заявки: в прототипе нет авторизации и
реальных платёжных событий. Предлагаемая архитектура записи (аутентификация, права, вебхук
платежей, аудит, идемпотентность) описана в [ARCHITECTURE.md](ARCHITECTURE.md).
