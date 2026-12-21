import fs from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { SCENARIO_IDS } from '../../shared/types';

async function downloadInvoice(page: Page): Promise<{ download: Download; bytes: Buffer }> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Скачать счёт PDF' }).click(),
  ]);
  const filePath = await download.path();
  if (!filePath) throw new Error('Playwright did not save the downloaded invoice');
  return { download, bytes: fs.readFileSync(filePath) };
}

test.describe('исходная заявка (desktop)', () => {
  test('показывает номер, статус, 10 позиций, итог 131 786 ₽ и реквизиты', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: 'Заявка № 853933' })).toBeVisible();
    await expect(page.locator('#status-title')).toHaveText('Подбираем товары');
    await expect(page.locator('.hero-body')).toContainText('9 из 10 позиций подобраны');
    await expect(page.locator('.hero-body')).toContainText('Тройник DN160/110 45°');

    await expect(page.locator('.total-amount')).toHaveText('131 786 ₽');
    await expect(page.locator('.total-card')).toContainText('За 9 подобранных позиций из 10');
    await expect(page.locator('.total-card')).toContainText('Итог может измениться');

    await expect(page.locator('.pos')).toHaveCount(10);
    await expect(page.locator('.pos--pending')).toHaveCount(1);
    await expect(page.locator('.pos--pending')).toContainText('Ожидает подбора');
    await expect(page.locator('.pos--pending')).toContainText('сумма не определена');
    await expect(page.locator('.pos').first()).toContainText('Труба ПВХ Sinikon DN110×3,2 SN4, 3000 мм');
    await expect(page.locator('.pos').first()).toContainText('DEMO-001');
    await expect(page.locator('.pos').first()).toContainText('Предложение поставщика');
    await expect(page.locator('.pos').first()).toContainText('срок отгрузки: 2-3 рабочих дня после оплаты');

    await expect(page.locator('.invoice-card .badge')).toHaveText('Счёт не оплачен');
    await expect(page.locator('.invoice-card')).toContainText('Счёт DEMO-853933');
    await expect(page.locator('.invoice-meta')).toContainText('на 9 из 10 позиций');
    await expect(page.locator('#invoice')).not.toContainText('Учебный счёт');
    await expect(page.locator('#invoice')).not.toContainText('Оплата — отдельно');
    await expect(page.locator('.total-card')).not.toContainText('НДС');
    await expect(page.locator('#requisites')).toContainText('ООО Учебный покупатель');
    await expect(page.locator('#requisites')).toContainText('0000000000');
    await expect(page.locator('#requisites')).toContainText('000000000');
    await expect(page.locator('#requisites')).toContainText('buyer@example.com');

    const steps = page.locator('.hero-step');
    await expect(steps).toHaveCount(5);
    await expect(steps.locator('.hero-step-detail')).toHaveText([
      '19.12, 09:15',
      '20.12, 10:40',
      'Впереди',
      'Впереди',
      'Впереди',
    ]);
    await expect(steps.nth(0)).toHaveClass(/hero-step--done/);
    await expect(steps.nth(1)).toHaveClass(/hero-step--current/);
    await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step');
    await expect(steps.nth(1)).toContainText('Подбираем товары');
    await expect(page.locator('.hero-step--upcoming')).toHaveCount(3);
    await expect(page.locator('.history-card')).toHaveCount(0);
    await expect(page.locator('#history')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ход обработки' })).toHaveCount(0);

    await expect(page).toHaveTitle(/Заявка № 853933 · Подбираем товары/);
  });

  test('даты и время всех этапов — в верхнем степпере, по сценариям', async ({ page }) => {
    await page.goto('/?scenario=offer_ready');
    await expect(page.locator('.hero-step-detail')).toHaveText([
      '19.12, 09:15',
      '20.12, 10:40',
      '21.12, 12:05',
      'Впереди',
      'Впереди',
    ]);
    await expect(page.locator('.hero-step--done')).toHaveCount(2);
    await expect(page.locator('.hero-step--current')).toContainText('Предложение и счёт');

    await page.goto('/?scenario=shipped');
    await expect(page.locator('.hero-step-detail')).toHaveText([
      '19.12, 09:15',
      '20.12, 10:40',
      '21.12, 12:05',
      '21.12, 14:10',
      'Впереди',
    ]);

    await page.goto('/?scenario=completed');
    await expect(page.locator('.hero-step-detail')).toHaveText([
      '19.12, 09:15',
      '20.12, 10:40',
      '21.12, 12:05',
      '21.12, 14:10',
      '21.12, 14:55',
    ]);
    await expect(page.locator('.hero-step--done')).toHaveCount(5);
    await expect(page.locator('.hero-step--current')).toHaveCount(0);
  });

  test('на ноутбучном экране итог и кнопка счёта видны без прокрутки сайдбара', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 1500));

    const side = await page.locator('.side-col').boundingBox();
    const button = page.locator('.invoice-card .button');
    const totalBox = await page.locator('.total-card').boundingBox();
    const buttonBox = await button.boundingBox();
    expect(side).not.toBeNull();
    expect(totalBox).not.toBeNull();
    expect(buttonBox).not.toBeNull();
    expect(totalBox!.y + totalBox!.height).toBeLessThanOrEqual(side!.y + side!.height);
    expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(side!.y + side!.height + 1);
  });

  test('кнопка «Скачать счёт PDF» действительно скачивает исходный PDF', async ({ page }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Скачать счёт PDF' });
    await expect(link).toHaveAttribute('href', /scenario=base/);

    const { download, bytes } = await downloadInvoice(page);
    expect(download.suggestedFilename()).toBe('invoice-demo.pdf');
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.length).toBe(79_481);
  });

  test('фильтры «Все / Подобрано / Ждут подбора» меняют список позиций', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.pos')).toHaveCount(10);

    await page.getByRole('button', { name: 'Ждут подбора 1' }).click();
    await expect(page.locator('.pos')).toHaveCount(1);
    await expect(page.locator('.pos--pending')).toHaveCount(1);

    await page.getByRole('button', { name: 'Подобрано 9' }).click();
    await expect(page.locator('.pos')).toHaveCount(9);
    await expect(page.locator('.pos--pending')).toHaveCount(0);

    await page.getByRole('button', { name: 'Все 10' }).click();
    await expect(page.locator('.pos')).toHaveCount(10);
  });
});

test.describe('демо-режим', () => {
  test('переключение в «Предложение готово» меняет статус, итог, оплату и счёт', async ({ page }) => {
    await page.goto('/');
    await page.locator('.demo-trigger').click();

    const dialog = page.getByRole('dialog', { name: 'Состояние заявки' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.demo-option')).toHaveCount(7);

    await dialog.getByRole('button', { name: /Предложение готово/ }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page).toHaveURL(/scenario=offer_ready/);

    await expect(page.locator('#status-title')).toHaveText('Предложение готово');
    await expect(page.locator('.hero-body')).toContainText('Все 10 позиций подобраны');
    await expect(page.locator('.total-amount')).toHaveText('134 146 ₽');
    await expect(page.locator('.invoice-card .badge')).toHaveText('Ожидает оплаты');
    await expect(page.locator('.invoice-meta')).toContainText('на 10 из 10 позиций');
    await expect(page.locator('.total-card')).toContainText('Все позиции подобраны — итог окончательный');
    await expect(page.locator('.hero-step--done')).toHaveCount(2);
    await expect(page.locator('.hero-step--current')).toContainText('Предложение и счёт');
    await expect(page.locator('.hero-step--upcoming')).toHaveCount(2);
    await expect(page.locator('.pos')).toHaveCount(10);
    await expect(page.locator('.pos--pending')).toHaveCount(0);
    await expect(page.locator('.demo-banner')).toContainText('Демо-сценарий');

    const { download, bytes } = await downloadInvoice(page);
    expect(download.suggestedFilename()).toBe('invoice-demo-10.pdf');
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(100_000);
  });

  test('URL сценария шарится, кнопка «Назад» возвращает исходную заявку', async ({ page }) => {
    await page.goto('/?scenario=offer_ready');
    await expect(page.locator('#status-title')).toHaveText('Предложение готово');
    await expect(page.locator('.total-amount')).toHaveText('134 146 ₽');

    await page.goto('/');
    await page.locator('.demo-trigger').click();
    await page.getByRole('button', { name: /Отгружаем/ }).click();
    await expect(page.locator('#status-title')).toHaveText('Отгружаем');
    await expect(page.locator('.invoice-card .badge')).toHaveText('Оплачен');
    await expect(page).toHaveURL(/scenario=in_fulfillment/);

    await page.goBack();
    await expect(page.locator('#status-title')).toHaveText('Подбираем товары');
    await expect(page.locator('.total-amount')).toHaveText('131 786 ₽');
  });

  test('«Сбросить к исходным» возвращает base без параметра scenario', async ({ page }) => {
    await page.goto('/?scenario=offer_ready');
    await page.locator('.demo-trigger').click();
    await page.getByRole('button', { name: 'Сбросить к исходным' }).click();

    await expect(page.locator('#status-title')).toHaveText('Подбираем товары');
    await expect(page.locator('.total-amount')).toHaveText('131 786 ₽');
    expect(new URL(page.url()).searchParams.has('scenario')).toBe(false);
  });

  test('сценарий «получена»: нет счёта, итог — прочерк, 10 ожидающих позиций', async ({ page }) => {
    await page.goto('/?scenario=received');
    await expect(page.locator('#status-title')).toHaveText('Заявка получена');
    await expect(page.locator('.total-amount')).toHaveText('—');
    await expect(page.locator('.pos--pending')).toHaveCount(10);
    await expect(page.locator('.pos--pending').first()).toContainText('Подбор ещё не начат');
    await expect(page.locator('.invoice-card')).toContainText('Счёт ещё не сформирован');
    await expect(page.locator('.invoice-card .badge')).toHaveText('Счёт ещё не выставлен');
    await expect(page.getByRole('link', { name: 'Скачать счёт PDF' })).toHaveCount(0);
  });

  test('сценарий «processing»: 4 из 10, итог 54 734 ₽, демо-счёт на 4 позиции', async ({ page }) => {
    await page.goto('/?scenario=processing');
    await expect(page.locator('.hero-body')).toContainText('4 из 10 позиций подобраны');
    await expect(page.locator('.total-amount')).toHaveText('54 734 ₽');
    await expect(page.locator('.pos')).toHaveCount(10);
    await expect(page.locator('.pos--pending')).toHaveCount(6);

    const { download, bytes } = await downloadInvoice(page);
    expect(download.suggestedFilename()).toBe('invoice-demo-4.pdf');
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('сценарий «Завершена»: все шаги пройдены, оплата получена', async ({ page }) => {
    await page.goto('/?scenario=completed');
    await expect(page.locator('#status-title')).toHaveText('Заявка завершена');
    await expect(page.locator('.hero-step--current')).toHaveCount(0);
    await expect(page.locator('.hero-step--done')).toHaveCount(5);
    await expect(page.locator('.invoice-card .badge')).toHaveText('Оплачен');
    await expect(page.locator('.pos--pending')).toHaveCount(0);
    await expect(page.locator('.hero-next')).toHaveCount(0);
    await expect(page.locator('.hero-step--done')).toHaveCount(5);
    await expect(page.locator('.hero-step--current')).toHaveCount(0);
    await expect(page.locator('.hero-step--upcoming')).toHaveCount(0);
    await expect(page.locator('.hero-step--done').last()).toContainText('21.12, 14:55');
  });

  test('shipped: текущий шаг — «Отгрузка», «Завершена» ещё впереди', async ({ page }) => {
    await page.goto('/?scenario=shipped');
    await expect(page.locator('#status-title')).toHaveText('Отгружено');
    await expect(page.locator('.hero-step--current .hero-step-label')).toHaveText('Отгрузка');
    await expect(page.locator('.hero-step--upcoming .hero-step-label')).toHaveText('Завершена');
    await expect(page.locator('.hero-step--done')).toHaveCount(3);
    await expect(page.locator('.total-card')).toContainText('ИТОГ ПО ЗАЯВКЕ');
  });

  test('200 с HTML вместо JSON — понятная ошибка, а не белый экран', async ({ page }) => {
    await page.route('**/api/orders/853933*', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>SPA</title>' }),
    );
    await page.goto('/');
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Не удалось показать заявку');
    await expect(alert).toContainText('неожиданный ответ');
  });

  test('клик по padding диалога не закрывает его, клик по backdrop — закрывает', async ({ page }) => {
    await page.goto('/');
    await page.locator('.demo-trigger').click();
    const dialog = page.locator('dialog.demo-dialog');
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    if (!box) throw new Error('dialog has no box');
    await page.mouse.click(box.x + 5, box.y + box.height / 2);
    await expect(dialog).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog).not.toBeVisible();
  });

  test('неизвестный сценарий показывает ошибку и кнопку возврата к исходной заявке', async ({ page }) => {
    await page.goto('/?scenario=unknown');
    await expect(page.getByRole('alert')).toContainText('Не удалось показать заявку');
    await expect(page.getByRole('alert')).toContainText('Неизвестный демо-сценарий');
    await page.getByRole('button', { name: 'Показать исходную заявку' }).click();
    await expect(page.locator('#status-title')).toHaveText('Подбираем товары');
    await expect(page.locator('.total-amount')).toHaveText('131 786 ₽');
  });
});

test.describe('мобильная вёрстка 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('стартовый экран без горизонтального скролла, мобильные элементы видны', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#status-title')).toHaveText('Подбираем товары');

    await expect(page.locator('.hero-ring')).toBeHidden();
    await expect(page.locator('.hero-bars')).toBeVisible();
    await expect(page.locator('.hero-steps')).toBeVisible();
    await expect(page.locator('.pos')).toHaveCount(10);
    await expect(page.locator('.hero-step')).toHaveCount(5);
    await expect(page.locator('.hero-step-detail')).toHaveCount(5);
    await expect(page.locator('.history-card')).toHaveCount(0);

    const sizes = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(sizes.scrollWidth).toBe(sizes.viewport);
  });

  test('демо-режим и счёт работают на телефоне', async ({ page }) => {
    await page.goto('/');
    await page.locator('.demo-trigger').click();
    const dialog = page.getByRole('dialog', { name: 'Состояние заявки' });
    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();
    expect(box?.width ?? 999).toBeLessThanOrEqual(390);

    await dialog.getByRole('button', { name: /Предложение готово/ }).click();
    await expect(page.locator('#status-title')).toHaveText('Предложение готово');
    await expect(page.locator('.total-amount')).toHaveText('134 146 ₽');

    const scroll = await page.evaluate(() => ({
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(scroll.scrollWidth).toBe(scroll.viewport);

    const { download, bytes } = await downloadInvoice(page);
    expect(download.suggestedFilename()).toBe('invoice-demo-10.pdf');
    expect(bytes.length).toBeGreaterThan(100_000);
  });
});


test.describe('доступность (axe-core)', () => {
  test('все семь сценариев проходят автоматический аудит без нарушений', async ({ page }) => {
    for (const scenario of SCENARIO_IDS) {
      await page.goto(scenario === 'base' ? '/' : `/?scenario=${scenario}`);
      await expect(page.locator('#status-title')).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations, `scenario=${scenario}: ${results.violations.map((v) => v.id).join(', ')}`).toEqual([]);
    }

    // Открытый диалог демо-режима (ждём окончания анимации 180 мс).
    await page.goto('/');
    await page.locator('.demo-trigger').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(300);
    const dialogResults = await new AxeBuilder({ page }).analyze();
    expect(dialogResults.violations.map((v) => v.id)).toEqual([]);
  });
});
