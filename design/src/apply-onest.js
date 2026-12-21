// Применяет Onest ко всем текстовым узлам, которые остались на Inter с начертаниями,
// которые точно есть у Onest. Запуск:
//   openpencil eval design/cabinet.fig --stdin -w < design/src/apply-onest.js
// (При необходимости сначала --page-id <страницы 02> — скрипт работает с текущей страницей.)
const map = {
  Regular: 'Regular',
  Medium: 'Medium',
  SemiBold: 'SemiBold',
  'Semi Bold': 'SemiBold',
  Bold: 'Bold',
  ExtraBold: 'ExtraBold',
};

for (const style of ['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold']) {
  await figma.loadFontAsync({ family: 'Onest', style });
}

let changed = 0;
let skipped = 0;
for (const text of figma.currentPage.findAll((node) => node.type === 'TEXT')) {
  if (!text.fontName || text.fontName.family !== 'Inter') continue;
  const style = map[text.fontName.style];
  if (!style) {
    skipped++;
    continue;
  }
  text.fontName = { family: 'Onest', style };
  changed++;
}

return `Onest: ${changed} text nodes changed, ${skipped} skipped`;
