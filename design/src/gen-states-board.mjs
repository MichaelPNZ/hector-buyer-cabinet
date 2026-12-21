import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const prelude = fs.readFileSync(path.join(here, 'prelude.jsx.txt'), 'utf8');

const jsx = prelude + `
const PROCESSING = [
  { n: '01', code: 'received', label: 'Заявка получена', tone: '#9AA7A1', when: 'Заявка поступила в систему. Специалист ещё не начал подбор.', action: 'Не требуется', next: 'Далее → «Подбираем товары»' },
  { n: '02', code: 'processing', label: 'Подбираем товары', tone: '#C58A14', when: 'Ищем товары поставщиков и фиксируем цены. Показываем прогресс: «9 из 10 подобрано».', action: 'Не требуется', next: 'Далее → «Предложение готово», когда подобраны все позиции' },
  { n: '03', code: 'offer_ready', label: 'Предложение готово', tone: '#175A40', when: 'Все позиции подобраны, счёт сформирован. Проверьте состав и цену.', action: 'Проверить предложение и оплатить счёт', next: 'Далее → «Отгружаем» после оплаты' },
  { n: '04', code: 'in_fulfillment', label: 'Отгружаем', tone: '#2C7A6B', when: 'Оплата получена. Собираем заказ и передаём в доставку.', action: 'Не требуется', next: 'Далее → «Отгружено»' },
  { n: '05', code: 'shipped', label: 'Отгружено', tone: '#2C7A6B', when: 'Заказ передан в доставку. Сроки — в строке каждой позиции.', action: 'Не требуется', next: 'Далее → «Завершена»' },
  { n: '06', code: 'completed', label: 'Завершена', tone: '#18241F', when: 'Заказ доставлен. Заявка закрыта.', action: 'Не требуется', next: 'Конец цепочки' },
];
const PAYMENT = [
  { label: 'Счёт ещё не выставлен', tone: '#9AA7A1', when: 'Счёт не сформирован: пока не подобрана ни одна позиция. Оплата не требуется.' },
  { label: 'Счёт не оплачен', tone: '#C58A14', when: 'Счёт сформирован на подобранные позиции. В «Предложение готово» показываем «Ожидает оплаты» и призыв оплатить.' },
  { label: 'Оплачен', tone: '#175A40', when: 'Платёж поступил. После оплаты заявка переходит в «Отгружаем» — это отдельный переход обработки.' },
];
const DEMO = [
  { s: 'received', p: 'Заявка получена', c: '0 из 10', pay: 'не выставлен', inv: 'нет' },
  { s: 'processing', p: 'Подбираем товары', c: '4 из 10', pay: 'не оплачен', inv: 'демо-PDF · 4 позиции' },
  { s: 'base (по умолчанию)', p: 'Подбираем товары', c: '9 из 10', pay: 'не оплачен', inv: 'исходный PDF · 9 позиций' },
  { s: 'offer_ready', p: 'Предложение готово', c: '10 из 10', pay: 'ожидает оплаты', inv: 'демо-PDF · 10 позиций' },
  { s: 'in_fulfillment', p: 'Отгружаем', c: '10 из 10', pay: 'оплачен', inv: 'демо-PDF · 10 позиций' },
  { s: 'shipped', p: 'Отгружено', c: '10 из 10', pay: 'оплачен', inv: 'демо-PDF · 10 позиций' },
  { s: 'completed', p: 'Завершена', c: '10 из 10', pay: 'оплачен', inv: 'демо-PDF · 10 позиций' },
];

return (
  <Frame name="Статусы · система" w={1440} h="hug" bg={C.paper} flex="col" px={64} py={56} gap={36} font="Onest" color={C.ink}>
    <Frame flex="col" gap={10}>
      <Text font="JetBrains Mono" size={12} color={C.muted} letterSpacing={1.2}>ДИЗАЙН-СИСТЕМА · СТАТУСЫ</Text>
      <Text size={46} weight={600} letterSpacing={-1.2} lineHeight="108%">Что видит покупатель</Text>
      <Text size={16} color={C.soft} w={900} lineHeight="145%">Статус обработки и статус оплаты — две независимые оси. Обработка отвечает на вопрос «что сейчас делает компания», оплата — «что должен сделать покупатель».</Text>
    </Frame>

    <Frame flex="col" gap={14} w="fill">
      <Frame flex="row" justify="between" items="end">
        <Text size={26} weight={600} letterSpacing={-0.4}>Обработка заявки</Text>
        <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={0.8}>6 СОСТОЯНИЙ · ОДНА ЦЕПОЧКА</Text>
      </Frame>
      <Frame flex="row" wrap gap={14} w="fill">
        {PROCESSING.map((s) => (
          <Frame w={428} flex="col" gap={10} bg={C.surface} rounded={18} stroke={C.line} strokeWidth={1} p={22}>
            <Frame flex="row" justify="between" items="center">
              <Text font="JetBrains Mono" size={11} color={C.muted}>{s.n}</Text>
              <Frame flex="row" gap={6} items="center">
                <Ellipse w={7} h={7} bg={s.tone} />
                <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.5}>{s.code}</Text>
              </Frame>
            </Frame>
            <Text size={24} weight={600} letterSpacing={-0.4}>{s.label}</Text>
            <Text size={13} lineHeight="145%" color={C.soft} w="fill">{s.when}</Text>
            <Frame w="fill" h={1} bg={C.line} />
            <Frame flex="row" gap={10}>
              <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8} w={70}>ДЕЙСТВИЕ</Text>
              <Text size={12} weight={s.action === 'Не требуется' ? 400 : 600} color={s.action === 'Не требуется' ? C.muted : C.ink} w="fill">{s.action}</Text>
            </Frame>
            <Text size={12} color={C.faint} w="fill">{s.next}</Text>
          </Frame>
        ))}
      </Frame>
    </Frame>

    <Frame flex="col" gap={14} w="fill">
      <Frame flex="row" justify="between" items="end">
        <Text size={26} weight={600} letterSpacing={-0.4}>Оплата — отдельная ось</Text>
        <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={0.8}>НЕ ВХОДИТ В СТЕППЕР ОБРАБОТКИ</Text>
      </Frame>
      <Frame flex="row" gap={14} w="fill">
        {PAYMENT.map((s) => (
          <Frame w={428} flex="col" gap={8} bg={C.surface} rounded={18} stroke={C.line} strokeWidth={1} p={22}>
            <Frame flex="row" gap={8} items="center">
              <Ellipse w={8} h={8} bg={s.tone} />
              <Text size={18} weight={600}>{s.label}</Text>
            </Frame>
            <Text size={13} lineHeight="145%" color={C.soft} w="fill">{s.when}</Text>
          </Frame>
        ))}
      </Frame>
    </Frame>

    <Frame flex="col" gap={14} w="fill">
      <Frame flex="row" justify="between" items="end">
        <Text size={26} weight={600} letterSpacing={-0.4}>Демо-сценарии</Text>
        <Text font="JetBrains Mono" size={11} color={C.muted} letterSpacing={0.8}>?scenario=…</Text>
      </Frame>
      <Frame w="fill" bg={C.surface} rounded={18} stroke={C.line} strokeWidth={1} overflow="hidden" flex="col">
        <Frame w="fill" flex="row" gap={12} px={20} py={12} bg={C.paper2}>
          {['SCENARIO', 'ОБРАБОТКА', 'ПОДОБРАНО', 'ОПЛАТА', 'СЧЁТ'].map((h, i) => (
            <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={0.8} w={i === 0 ? 250 : i === 1 ? 220 : i === 2 ? 110 : i === 3 ? 170 : 280}>{h}</Text>
          ))}
        </Frame>
        {DEMO.map((r, i) => (
          <Frame w="fill" flex="row" gap={12} px={20} py={13} stroke={C.line} strokeWidth={1} strokeWeights={{ top: 1 }}>
            <Text font="JetBrains Mono" size={12} weight={i === 2 ? 600 : 400} color={i === 2 ? C.ink : C.soft} w={250}>{r.s}</Text>
            <Text size={13} weight={i === 2 ? 600 : 400} color={C.ink} w={220}>{r.p}</Text>
            <Text font="JetBrains Mono" size={12} color={C.soft} w={110}>{r.c}</Text>
            <Text size={13} color={C.soft} w={170}>{r.pay}</Text>
            <Text size={13} color={C.soft} w={280}>{r.inv}</Text>
          </Frame>
        ))}
      </Frame>
      <Text size={12} color={C.faint} w={1100} lineHeight="145%">Демо-данные: в сценариях «10 из 10» позиция 10 получает учебное предложение DEMO-010 — 590 ₽ × 4 шт. = 2 360 ₽. Итог 134 146 ₽. Эти данные не входят в исходные материалы и нужны только чтобы показать переходы.</Text>
    </Frame>

    <Frame flex="row" gap={14} w="fill">
      <Frame flex="col" gap={6} bg={C.forest} rounded={18} p={24} grow={1}>
        <Text font="JetBrains Mono" size={10} color={C.lime} letterSpacing={1}>ПРИНЦИП</Text>
        <Text size={20} weight={600} color={C.onDark}>Покупатель всегда видит, что делать дальше</Text>
        <Text size={13} color="#C9D8D0" lineHeight="145%" w="fill">Пока идёт подбор — «от вас ничего не требуется». Когда всё подобрано — «проверьте и оплатите счёт». После оплаты — снова никаких действий: ждите отгрузку.</Text>
      </Frame>
      <Frame flex="col" gap={6} bg={C.surface} rounded={18} p={24} grow={1} stroke={C.line} strokeWidth={1}>
        <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={1}>ГРАНИЦЫ</Text>
        <Text size={20} weight={600}>Статус оплаты не меняет обработку сам по себе</Text>
        <Text size={13} color={C.soft} lineHeight="145%" w="fill">Оплата — отдельное событие. В прототипе она не подключена: показываем статус из данных и объясняем, что оплата учебная. Переходы «Предложение готово → Отгружаем» описаны как бизнес-правило.</Text>
      </Frame>
    </Frame>
  </Frame>
);
`;

fs.writeFileSync(path.join(here, 'build', 'states-board.jsx'), jsx);
fs.writeFileSync(path.join(here, 'build', 'args-states-board.json'), JSON.stringify({ jsx, x: 0, y: 0 }));
console.log('wrote states-board.jsx', jsx.length);
