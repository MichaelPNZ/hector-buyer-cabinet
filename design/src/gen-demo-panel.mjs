import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const prelude = fs.readFileSync(path.join(here, 'prelude.jsx.txt'), 'utf8');

const jsx = prelude + `
const OPTIONS = [
  { label: 'Заявка получена', sub: '0 из 10 подобрано', scenario: 'received' },
  { label: 'Подбираем товары', sub: '4 из 10 подобрано · в работе', scenario: 'processing' },
  { label: 'Подбираем товары', sub: '9 из 10 подобрано · исходные данные', scenario: 'base', active: true },
  { label: 'Предложение готово', sub: '10 из 10 · ждём оплату', scenario: 'offer_ready' },
  { label: 'Отгружаем', sub: '10 из 10 · оплачено', scenario: 'in_fulfillment' },
  { label: 'Отгружено', sub: '10 из 10 · оплачено', scenario: 'shipped' },
  { label: 'Завершена', sub: '10 из 10 · оплачено', scenario: 'completed' },
];

return (
  <Frame name="Демо-панель · поповер" w={460} h="hug" bg={C.white} rounded={22} flex="col" p={24} gap={14} shadow="0 24 48 #0000001F, 0 2 6 #0000000F" stroke={C.line} strokeWidth={1} font="Onest" color={C.ink}>
    <Frame flex="row" justify="between" items="start">
      <Frame flex="col" gap={4}>
        <Text font="JetBrains Mono" size={10} color={C.muted} letterSpacing={1.2}>ДЕМО-РЕЖИМ</Text>
        <Text size={22} weight={600} letterSpacing={-0.3}>Состояние заявки</Text>
      </Frame>
      <Frame w={32} h={32} rounded={10} bg={C.paper} flex="row" items="center" justify="center">
        <Icon name="lucide:x" size={16} color={C.soft} />
      </Frame>
    </Frame>
    <Text size={13} color={C.soft} w="fill" lineHeight="145%">Переключайте состояния, чтобы увидеть, как меняется кабинет. Это учебные данные — исходная заявка не меняется.</Text>
    <Frame flex="col" gap={4} w="fill">
      {OPTIONS.map((o) => (
        <Frame w="fill" flex="row" gap={10} items="center" p={10} rounded={12} bg={o.active ? C.moss : C.white}>
          <Frame w={18} h={18} rounded={9} stroke={o.active ? C.mossInk : C.lineStrong} strokeWidth={1} flex="row" items="center" justify="center">
            {o.active ? <Ellipse w={10} h={10} bg={C.mossInk} /> : null}
          </Frame>
          <Frame flex="col" gap={1} grow={1}>
            <Text size={14} weight={600} color={C.ink}>{o.label}</Text>
            <Text size={12} color={C.muted}>{o.sub}</Text>
          </Frame>
          {o.active ? <Text font="JetBrains Mono" size={9} color={C.mossInk} letterSpacing={0.7}>ВЫБРАНО</Text> : null}
        </Frame>
      ))}
    </Frame>
    <Frame w="fill" h={1} bg={C.line} />
    <Frame w="fill" flex="row" justify="between" items="center">
      <Text size={12} weight={600} color={C.mossInk} textDecoration="underline">Сбросить к исходным</Text>
      <Text font="JetBrains Mono" size={10} color={C.faint}>?scenario=offer_ready</Text>
    </Frame>
    <Text size={11} color={C.faint} lineHeight="140%" w="fill">Сценарий хранится в адресе страницы — ссылку на нужное состояние можно отправить проверяющему.</Text>
  </Frame>
);
`;

fs.writeFileSync(path.join(here, 'build', 'demo-panel.jsx'), jsx);
fs.writeFileSync(path.join(here, 'build', 'args-demo-panel.json'), JSON.stringify({ jsx, x: 1520, y: 0 }));
console.log('wrote demo-panel.jsx', jsx.length);
