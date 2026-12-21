# Дизайн: OpenPencil → код

**Сначала макет, потом вёрстка.** Исходник дизайна — [`cabinet.fig`](cabinet.fig), сделан в
OpenPencil (v0.17 CLI, файл открывается и в приложении OpenPencil). Прежде чем писать React/CSS,
мы нарисовали в нём экраны и дизайн-систему статусов, экспортировали превью и только после
этого переносили токены и структуру в `web/src/styles.css` и компоненты.

## Что внутри `.fig`

2 страницы, 1829 узлов (1606 на 01, 223 на 02):

### `01 · Кабинет — Desktop`

| Фрейм | Размер | Что показывает |
|---|---|---|
| `Desktop · Подбираем · 1440` | 1440×2877 | исходное состояние: 9 из 10, pending-позиция, «предварительный итог», неоплаченный счёт |
| `Desktop · Предложение готово · 1440` | 1440×2905 | 10 из 10, действие покупателя, итог 134 146 ₽, ожидает оплаты |
| `Mobile · Подбираем · 390` | 390×4128 | мобильная вёрстка исходного состояния |
| `Mobile · Предложение готово · 390` | 390×4114 | мобильная вёрстка состояния «готово к оплате» |

### `02 · Статусы и демо`

| Фрейм | Что показывает |
|---|---|
| `Статусы · система` | 6 состояний обработки, 3 состояния оплаты, таблица 7 демо-сценариев, принципы |
| `Демо-панель · поповер` | поповер «Состояние заявки» (7 опций, выбранная, сброс, `?scenario=…`) |

## Превью

Экспортированы из `.fig` через `openpencil export` (PNG, 1×):

- [`export/desktop-podbirayem.png`](export/desktop-podbirayem.png)
- [`export/desktop-predlozhenie.png`](export/desktop-predlozhenie.png)
- [`export/mobile-podbirayem.png`](export/mobile-podbirayem.png)
- [`export/mobile-predlozhenie.png`](export/mobile-predlozhenie.png)
- [`export/statusy.png`](export/statusy.png)
- [`export/demo-panel.png`](export/demo-panel.png)

## Дизайн-токены

| Токен | Значение | Где |
|---|---|---|
| paper | `#F2EFE7` | фон страницы |
| surface | `#FBFAF7` | карточки |
| ink / soft / muted / faint | `#18241F` / `#3B4A43` / `#68766F` / `#8C9891` | текст |
| line / line-strong | `#DBDFD6` / `#C5CDC2` | границы |
| forest | `#123F32` | тёмная карточка статуса, кнопки |
| lime | `#D8F06A` | акцент на тёмном (кольцо прогресса, «сейчас») |
| moss | `#E2EFE7` | успех, «подобрано» |
| amber-bg / amber-ink | `#FBEDCC` / `#7A5300` | «ожидает подбора», «не оплачен», предупреждения |
| радиусы | карточки 22–28, строки позиций 18, кнопки 12, чипы 999 | |
| шрифты | Onest (400/500/600/700) + JetBrains Mono (400/500) | `web/public/fonts/`, OFL |
| сетка | контент 1200 px (по 120 px на 1440), сайдбар 400, gap 28 | |
| брейкпоинты в коде | 1180 (одна колонка), 980 (скрыть nav), 720 (мобильная), 420 | |

Цвета и размеры в коде — те же значения в CSS custom properties (`web/src/styles.css`, блок
`:root`). Исключение: в коде `--muted` = `#5F6C64` и `--faint` = `#626F67` (чуть темнее макетных
`#68766F`/`#8C9891`) — чтобы мелкие подписи проходили контраст WCAG AA на светлом фоне. Иконки — `lucide-react` (в макете — Iconify `lucide:*`).

## Как пересобрать макет

Макет собирался программно через **OpenPencil CLI** (headless, без GUI):

```bash
# 1. Пустой .fig и страницы
printf '<html><body></body></html>' > /tmp/blank.html
openpencil import /tmp/blank.html -o cabinet.fig --pageName "01 · Кабинет — Desktop" --json
openpencil tool call create_page cabinet.fig --args '{"name":"02 · Статусы и демо"}' -w

# 2. Скрипты-генераторы в design/src пишут JSX и args-*.json в design/src/build/
node design/src/gen-desktop-base.mjs
node design/src/gen-desktop-offer.mjs
node design/src/gen-mobile-base.mjs
node design/src/gen-mobile-offer.mjs
node design/src/gen-states-board.mjs
node design/src/gen-demo-panel.mjs

# 3. Рендер JSX в .fig (координаты фреймов — в args-файлах; desktop-offer сдвигается на x=1540)
openpencil tool call render cabinet.fig --args-file design/src/build/args-desktop-base.json -w
# ...и так для остальных args-файлов; второй странице — --page-id <id страницы 02>

# 4. Шрифт Onest для всех текстов (в генераторах по умолчанию Inter → Onest, Semi Bold → SemiBold)
openpencil eval cabinet.fig --stdin -w < design/src/apply-onest.js

# 5. Экспорт превью
openpencil export cabinet.fig --node <id фрейма> -s 1 -o design/export/desktop-podbirayem.png
```

- `design/src/prelude.jsx.txt` — общие компоненты макета: `Header`, `Footer`, `Hero`, `Stepper`,
  `ItemRow`, `History`, `FilterChip`, `StatusChip`, токены `C`.
- `design/src/gen-*.mjs` — данные берутся из `materials/order.json`; цифры в макете не
  набирались руками.
- `design/src/build/` — генерируемые JSX/args; в `.gitignore` (пересоздаются скриптами).
- `design/src/apply-onest.js` — пост-обработка: заменить Inter на Onest с сохранением начертания
  (в OpenPencil шрифт не наследуется от фрейма).
- После рендера проверяли `openpencil tool call analyze_overlaps ... --args '{"category":"parent-overflow"}'`
  — переполнений нет; `statusy.png` и `demo-panel.png` — финальные экспорты.

## Перенос в код

- Тёмная карточка статуса, кольцо прогресса (SVG circle, `stroke-dasharray`), 5-шаговый степпер,
  карточки позиций, жёлтая pending-карточка, сайдбар (итог / счёт / реквизиты), история, подвал —
  один в один по структуре макета; отличия — только добавленные состояния (ошибка загрузки,
  демо-баннер, фильтр).
- Адаптив: на ≤1180 сайдбар встаёт после позиций в порядке «итог → счёт → позиции → история →
  реквизиты» (CSS `order` + `display: contents`), на ≤720 — мобильные варианты из макета:
  кольцо заменяется полосой из 10 сегментов, степпер — вертикальным списком, строки позиций —
  карточками, у которых суммы уходят под разделитель.
- Тексты статусов, суммы и подписи приходят из API (`OrderView`), а не зашиты в JSX.
