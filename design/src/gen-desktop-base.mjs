import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const prelude = fs.readFileSync(path.join(here, 'prelude.jsx.txt'), 'utf8');
const order = JSON.parse(fs.readFileSync(path.join(root, 'materials/order.json'), 'utf8'));

const items = order.items.map((it) => ({
  id: it.id,
  clientName: it.clientName,
  supplierName: it.supplierName,
  supplierSku: it.supplierSku,
  quantity: it.quantity,
  unit: it.unit,
  unitPriceKopecks: it.unitPriceKopecks,
  lineTotalKopecks: it.lineTotalKopecks,
  eta: it.shippingEta,
  status: it.status,
}));

const ORDER = order.number;
const INVOICE = order.invoice.number;
const TOTAL = order.totalKopecks;

const data = `
const ITEMS = ${JSON.stringify(items)};
const ORDER_NO = ${JSON.stringify(ORDER)};
const INVOICE_NO = ${JSON.stringify(INVOICE)};
const TOTAL = ${TOTAL};
const EVENTS = [
  { title: 'Заявка получена', date: '19 декабря 2026, 09:15', current: false },
  { title: 'Начат подбор товаров', date: '20 декабря 2026, 10:40', current: false },
  { title: 'Подобрано 9 из 10 позиций', date: '21 декабря 2026, 11:20', current: true },
];
const STEPS = [
  { label: 'Получена', state: 'done' },
  { label: 'Подбираем товары', state: 'now' },
  { label: 'Предложение и счёт', state: 'todo' },
  { label: 'Отгрузка', state: 'todo' },
  { label: 'Завершена', state: 'todo' },
];
`;

const screen = `
return (
  <Frame name="Desktop · Подбираем · 1440" w={1440} h="hug" bg={C.paper} flex="col" font="Onest" color={C.ink}>
    <Header />
    <Frame name="Контент" w="fill" flex="col" px={120} pt={44} pb={40} gap={28}>
      <Frame name="Заголовок заявки" w="fill" flex="row" justify="between" items="end" gap={24}>
        <Frame flex="col" gap={10}>
          <Text font="JetBrains Mono" size={12} color={C.muted} letterSpacing={1.2}>КАБИНЕТ ПОКУПАТЕЛЯ / ЗАЯВКА</Text>
          <Text size={54} weight={600} letterSpacing={-1.6} lineHeight="108%">Заявка № {ORDER_NO}</Text>
          <Frame flex="row" items="center" gap={10}>
            <Text size={15} color={C.soft}>ООО «Учебный покупатель»</Text>
            <Ellipse w={3} h={3} bg={C.faint} />
            <Text size={15} color={C.muted}>Получена 19 декабря 2026</Text>
          </Frame>
        </Frame>
        <Frame flex="col" gap={6} items="end">
          <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={0.5}>ОБНОВЛЕНО 21.12.2026, 11:20</Text>
          <Text size={14} color={C.muted}>Счёт {INVOICE_NO} · учебный</Text>
        </Frame>
      </Frame>

      <Hero
        title="Подбираем товары"
        body="9 из 10 позиций подобраны. Осталась одна — «Тройник DN160/110 45°», 4 шт. Ищем товар у поставщика. От вас ничего не требуется."
        next="Что дальше: когда подберём последнюю позицию, вы получите предложение и счёт на оплату."
        num={9} denom={10} pct={0.9} steps={STEPS}
      />

      <Frame name="Основная сетка" w="fill" flex="row" gap={28} items="start">
        <Frame name="Левая колонка" w={772} flex="col" gap={22}>
          <Frame name="Позиции — заголовок" w="fill" flex="col" gap={14}>
            <Frame flex="row" justify="between" items="end">
              <Frame flex="col" gap={4}>
                <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={1.2}>СОСТАВ ЗАЯВКИ</Text>
                <Text size={30} weight={600} letterSpacing={-0.6}>Позиции заявки</Text>
              </Frame>
              <Text size={13} color={C.muted}>10 позиций · 9 подобрано</Text>
            </Frame>
            <Frame flex="row" gap={8} items="center">
              <FilterChip label="Все 10" active />
              <FilterChip label="Подобрано 9" />
              <FilterChip label="Ждут подбора 1" />
            </Frame>
          </Frame>
          <Frame name="Список позиций" w="fill" flex="col" gap={10}>
            {ITEMS.map((it) => <ItemRow it={it} mobile={false} />)}
          </Frame>
          <History events={EVENTS} nextText="Когда подберём последнюю позицию, вы получите предложение и счёт. Оплата — отдельным шагом." />
        </Frame>

        <Frame name="Правая колонка" w={400} flex="col" gap={20}>
          <Frame name="Итог" w="fill" bg={C.surface} rounded={22} stroke={C.line} strokeWidth={1} p={26} flex="col" gap={10}>
            <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={1.1}>ПРЕДВАРИТЕЛЬНЫЙ ИТОГ</Text>
            <Text font="JetBrains Mono" size={40} weight={600} letterSpacing={-1.4} lineHeight="112%">{money(TOTAL)}</Text>
            <Text size={14} color={C.soft}>За 9 подобранных позиций из 10</Text>
            <Frame w="fill" bg={C.amberBg} rounded={12} p={14} flex="row" gap={10} items="start">
              <Icon name="lucide:circle-alert" size={17} color={C.amberInk} />
              <Text size={13} color="#604400" w="fill" lineHeight="140%">Ещё 1 позиция ждёт подбора. Итог может измениться — сумма увеличится, когда мы найдём товар.</Text>
            </Frame>
            <Text size={12} color={C.faint} w="fill">Учебная сумма. НДС отдельно не начисляется.</Text>
          </Frame>

          <Frame name="Счёт и оплата" w="fill" bg={C.surface} rounded={22} stroke={C.line} strokeWidth={1} p={26} flex="col" gap={14}>
            <Frame flex="row" justify="between" items="start">
              <Frame flex="col" gap={4}>
                <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={1.1}>СЧЁТ НА ОПЛАТУ</Text>
                <Text size={20} weight={600}>Счёт {INVOICE_NO}</Text>
              </Frame>
              <Frame w={44} h={44} rounded={12} bg={C.moss} flex="row" items="center" justify="center">
                <Icon name="lucide:file-text" size={22} color={C.mossInk} />
              </Frame>
            </Frame>
            <Text size={13} color={C.muted}>PDF · 1 страница · 79 КБ</Text>
            <Frame w="fill" h={50} rounded={12} bg={C.forest} flex="row" gap={8} items="center" justify="center">
              <Icon name="lucide:download" size={17} color={C.onDark} />
              <Text size={15} weight={600} color={C.onDark}>Скачать счёт PDF</Text>
            </Frame>
            <Frame w="fill" flex="row" justify="between" items="center" pt={2}>
              <Text size={13} color={C.muted}>Оплата</Text>
              <Frame flex="row" gap={6} items="center" bg={C.amberBg} rounded={999} px={10} py={5}>
                <Ellipse w={6} h={6} bg="#C58A14" />
                <Text size={12} weight={600} color={C.amberInk}>Счёт не оплачен</Text>
              </Frame>
            </Frame>
            <Frame w="fill" h={1} bg={C.line} />
            <Text size={12} color={C.faint} lineHeight="140%" w="fill">Оплата — отдельно от обработки заявки. Учебный счёт, не для реальных платежей.</Text>
          </Frame>

          <Frame name="Реквизиты" w="fill" bg={C.surface} rounded={22} stroke={C.line} strokeWidth={1} p={26} flex="col" gap={14}>
            <Text size={20} weight={600}>Покупатель и плательщик</Text>
            <Text size={16} weight={500}>ООО «Учебный покупатель»</Text>
            <Frame w="fill" flex="row" gap={24}>
              <Frame flex="col" gap={2}>
                <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>ИНН</Text>
                <Text font="JetBrains Mono" size={14} color={C.ink}>0000000000</Text>
              </Frame>
              <Frame flex="col" gap={2}>
                <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>КПП</Text>
                <Text font="JetBrains Mono" size={14} color={C.ink}>000000000</Text>
              </Frame>
            </Frame>
            <Frame flex="col" gap={2}>
              <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>АДРЕС</Text>
              <Text size={14} color={C.soft}>Учебный адрес, дом 0</Text>
            </Frame>
            <Frame flex="col" gap={2}>
              <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>EMAIL</Text>
              <Text size={14} color={C.soft}>buyer@example.com</Text>
            </Frame>
            <Frame w="fill" h={1} bg={C.line} />
            <Text size={12} color={C.faint} lineHeight="140%" w="fill">Вымышленные учебные реквизиты. Не для реальных расчётов.</Text>
          </Frame>
        </Frame>
      </Frame>
    </Frame>
    <Footer />
  </Frame>
);
`;

const jsx = prelude + '\n' + data + '\n' + screen;
fs.mkdirSync(path.join(here, 'build'), { recursive: true });
fs.writeFileSync(path.join(here, 'build', 'desktop-base.jsx'), jsx);
const args = { jsx, x: 0, y: 0 };
fs.writeFileSync(path.join(here, 'build', 'args-desktop-base.json'), JSON.stringify(args));
console.log('wrote desktop-base.jsx', jsx.length);
