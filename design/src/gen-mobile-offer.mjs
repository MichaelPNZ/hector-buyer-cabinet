import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const prelude = fs.readFileSync(path.join(here, 'prelude.jsx.txt'), 'utf8');
const order = JSON.parse(fs.readFileSync(path.join(root, 'materials/order.json'), 'utf8'));

const items = order.items.map((it) => ({
  ...(it.id === 10 ? { supplierName: 'Тройник ПВХ для наружной канализации DN160/110, 45°', supplierSku: 'DEMO-010', unitPriceKopecks: 59000, lineTotalKopecks: 236000, eta: '2–3 рабочих дня после оплаты', status: 'matched' } : {}),
  id: it.id, clientName: it.clientName, supplierName: it.supplierName, supplierSku: it.supplierSku,
  quantity: it.quantity, unit: it.unit, unitPriceKopecks: it.unitPriceKopecks,
  lineTotalKopecks: it.lineTotalKopecks, eta: it.shippingEta, status: it.status,
}));
const ORDER = order.number;
const INVOICE = order.invoice.number;
const TOTAL = order.totalKopecks + 236000;

const data = `
const ITEMS = ${JSON.stringify(items)};
const ORDER_NO = ${JSON.stringify(ORDER)};
const INVOICE_NO = ${JSON.stringify(INVOICE)};
const TOTAL = ${TOTAL};
const STEPS = [
  { label: 'Заявка получена', state: 'done' },
  { label: 'Подбираем товары', state: 'done' },
  { label: 'Предложение и счёт', state: 'now' },
  { label: 'Отгрузка', state: 'todo' },
  { label: 'Завершена', state: 'todo' },
];
const EVENTS = [
  { title: 'Заявка получена', date: '19 декабря 2026, 09:15', current: false },
  { title: 'Начат подбор товаров', date: '20 декабря 2026, 10:40', current: false },
  { title: 'Подобрано 9 из 10 позиций', date: '21 декабря 2026, 11:20', current: false },
  { title: 'Все 10 позиций подобраны', date: '21 декабря 2026, 12:05', current: true },
];
`;

const screen = `
function MobileHero() {
  return (
    <Frame name="Статус заявки" w="fill" bg={C.forest} rounded={22} p={20} flex="col" gap={14}>
      <Frame flex="row" gap={8} items="center">
        <Ellipse w={7} h={7} bg={C.lime} />
        <Text font="JetBrains Mono" size={10} letterSpacing={1.2} color={C.onDarkMute}>СТАТУС ЗАЯВКИ</Text>
      </Frame>
      <Text size={30} weight={600} color={C.onDark} letterSpacing={-0.8} lineHeight="112%">Предложение готово</Text>
      <Text size={14} lineHeight="145%" color="#D6E0D9" w="fill">Все 10 позиций подобраны. Проверьте состав и цены, затем оплатите счёт — после оплаты начнём отгрузку.</Text>
      <Frame w="fill" flex="row" gap={4}>
        {Array.from({ length: 10 }).map((_, i) => <Rectangle w="fill" h={5} rounded={3} bg={i < 10 ? C.lime : '#2E5144'} />)}
      </Frame>
      <Frame flex="row" justify="between" items="center">
        <Text size={12} color={C.onDarkMute}>Прогресс подбора</Text>
        <Text font="JetBrains Mono" size={12} color={C.onDark}>10 / 10</Text>
      </Frame>
      <Frame w="fill" h={1} bg="#2B5042" />
      <Frame flex="col" gap={9}>
        {STEPS.map((s, i) => (
          <Frame flex="row" gap={9} items="center">
            <StepDot n={i + 1} state={s.state} />
            <Text size={13} weight={s.state === 'now' ? 600 : 500} color={s.state === 'todo' ? '#8FA99C' : s.state === 'now' ? C.onDark : C.onDarkSoft}>{s.label}</Text>
            {s.state === 'now' && <Text font="JetBrains Mono" size={10} color={C.lime} letterSpacing={0.6}>СЕЙЧАС</Text>}
          </Frame>
        ))}
      </Frame>
      <Frame w="fill" bg="#1B4B3B" rounded={12} p={12} flex="row" gap={8} items="start">
        <Icon name="lucide:arrow-right" size={14} color={C.lime} />
        <Text size={12} lineHeight="140%" color={C.lime} w="fill">Что дальше: оплатите счёт. Отгрузка начнётся после поступления оплаты.</Text>
      </Frame>
    </Frame>
  );
}

return (
  <Frame name="Mobile · Предложение готово · 390" w={390} h="hug" bg={C.paper} flex="col" font="Onest" color={C.ink}>
    <MobileHeader />
    <Frame name="Контент" w="fill" flex="col" px={16} pt={20} pb={28} gap={18}>
      <Frame flex="col" gap={5}>
        <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={1.1}>КАБИНЕТ ПОКУПАТЕЛЯ / ЗАЯВКА</Text>
        <Text size={32} weight={600} letterSpacing={-0.9} lineHeight="108%">Заявка № {ORDER_NO}</Text>
        <Text size={13} color={C.soft}>ООО «Учебный покупатель»</Text>
        <Frame flex="row" gap={8} items="center">
          <Text size={12} color={C.muted}>Получена 19 декабря 2026</Text>
          <Ellipse w={3} h={3} bg={C.faint} />
          <Text size={12} color={C.muted}>обновлено сегодня</Text>
        </Frame>
      </Frame>

      <MobileHero />

      <Frame name="Итог · мобильный" w="fill" bg={C.surface} rounded={22} stroke={C.line} strokeWidth={1} p={20} flex="col" gap={10}>
        <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={1}>ИТОГ К ОПЛАТЕ</Text>
        <Text font="JetBrains Mono" size={34} weight={600} letterSpacing={-1.2} lineHeight="112%">{money(TOTAL)}</Text>
        <Text size={13} color={C.soft}>За 10 подобранных позиций из 10</Text>
        <Frame w="fill" bg={C.moss} rounded={12} p={12} flex="row" gap={8} items="start">
          <Icon name="lucide:circle-check" size={15} color={C.mossInk} />
          <Text size={12} color={C.mossInk} w="fill" lineHeight="140%">Все позиции подобраны — итог окончательный.</Text>
        </Frame>
        <Frame w="fill" h={48} rounded={12} bg={C.forest} flex="row" gap={8} items="center" justify="center">
          <Icon name="lucide:download" size={16} color={C.onDark} />
          <Text size={14} weight={600} color={C.onDark}>Скачать счёт PDF</Text>
        </Frame>
        <Frame w="fill" flex="row" justify="between" items="center">
          <Text size={13} color={C.muted}>Оплата · счёт {INVOICE_NO}</Text>
          <Frame flex="row" gap={5} items="center" bg={C.amberBg} rounded={999} px={9} py={4}>
            <Ellipse w={5} h={5} bg="#C58A14" />
            <Text size={11} weight={600} color={C.amberInk}>Ожидает оплаты</Text>
          </Frame>
        </Frame>
        <Text size={11} color={C.faint} lineHeight="140%" w="fill">Учебный счёт, не для реальных платежей. Оплата — отдельно от обработки заявки.</Text>
      </Frame>

      <Frame name="Позиции — заголовок" w="fill" flex="col" gap={12}>
        <Frame flex="col" gap={3}>
          <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={1.1}>СОСТАВ ЗАЯВКИ</Text>
          <Text size={24} weight={600} letterSpacing={-0.5}>Позиции заявки</Text>
          <Text size={12} color={C.muted}>10 позиций · все подобраны</Text>
        </Frame>
        <Frame flex="row" gap={6} items="center">
          <FilterChip label="Все 10" active />
          <FilterChip label="Подобрано 10" />
          <FilterChip label="Ждут подбора 0" />
        </Frame>
      </Frame>

      <Frame name="Список позиций" w="fill" flex="col" gap={10}>
        {ITEMS.map((it) => <ItemRow it={it} mobile={true} />)}
      </Frame>

      <Frame name="Ход обработки" w="fill" bg={C.surface} rounded={22} stroke={C.line} strokeWidth={1} p={20} flex="col" gap={12}>
        <Text size={18} weight={600}>Ход обработки</Text>
        <Frame flex="col" gap={0}>
          {EVENTS.map((e, i) => (
            <Frame flex="row" gap={12} items="start">
              <Frame w={12} flex="col" items="center">
                {e.current ? <Ellipse w={9} h={9} bg={C.forest} /> : <Ellipse w={9} h={9} bg={C.surface} stroke={C.lineStrong} strokeWidth={2} />}
                {i < EVENTS.length - 1 && <Rectangle w={1} h={34} bg={C.line} />}
              </Frame>
              <Frame flex="col" gap={1} pb={12}>
                <Text size={13} weight={e.current ? 600 : 500}>{e.title}</Text>
                <Text font="JetBrains Mono" size={10} color={C.faint}>{e.date}</Text>
              </Frame>
            </Frame>
          ))}
        </Frame>
        <Frame w="fill" bg={C.paper} rounded={12} p={12} flex="col" gap={4}>
          <Text font="JetBrains Mono" size={10} letterSpacing={1} color={C.muted}>ДАЛЕЕ</Text>
          <Text size={12} lineHeight="140%" color={C.soft} w="fill">Оплатите счёт — после поступления оплаты заявка перейдёт в статус «Отгружаем».</Text>
        </Frame>
      </Frame>

      <Frame name="Реквизиты" w="fill" bg={C.surface} rounded={22} stroke={C.line} strokeWidth={1} p={20} flex="col" gap={12}>
        <Text size={18} weight={600}>Покупатель и плательщик</Text>
        <Text size={15} weight={500}>ООО «Учебный покупатель»</Text>
        <Frame w="fill" flex="row" gap={24}>
          <Frame flex="col" gap={2}>
            <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>ИНН</Text>
            <Text font="JetBrains Mono" size={13} color={C.ink}>0000000000</Text>
          </Frame>
          <Frame flex="col" gap={2}>
            <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>КПП</Text>
            <Text font="JetBrains Mono" size={13} color={C.ink}>000000000</Text>
          </Frame>
        </Frame>
        <Frame flex="col" gap={2}>
          <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>АДРЕС</Text>
          <Text size={13} color={C.soft}>Учебный адрес, дом 0</Text>
        </Frame>
        <Frame flex="col" gap={2}>
          <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8}>EMAIL</Text>
          <Text size={13} color={C.soft}>buyer@example.com</Text>
        </Frame>
        <Frame w="fill" h={1} bg={C.line} />
        <Text size={11} color={C.faint} lineHeight="140%" w="fill">Вымышленные учебные реквизиты. Не для реальных расчётов.</Text>
      </Frame>
    </Frame>
    <FooterMobile />
  </Frame>
);
`;

const jsx = prelude + '\n' + data + '\n' + screen;
fs.writeFileSync(path.join(here, 'build', 'mobile-offer.jsx'), jsx);
fs.writeFileSync(path.join(here, 'build', 'args-mobile-offer.json'), JSON.stringify({ jsx, x: 3500, y: 0 }));
console.log('wrote mobile-offer.jsx', jsx.length);
