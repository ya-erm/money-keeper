import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync } from '@tests/helpers';
import type { Page } from '@playwright/test';

test.use({ locale: 'ru-RU', viewport: { width: 390, height: 844 }, hasTouch: true });
test.setTimeout(75000);

const data = JSON.stringify({
  walletsEnabled: true,
  virtualWallets: [
    { id: 'home', name: 'Общий', color: '#199f83' },
    { id: 'daily', name: 'Личный', color: '#358adb' },
  ],
  categories: [
    ['food', 'Продукты', 'mdi:cart-outline'],
    ['home', 'Жильё', 'mdi:home-outline'],
    ['ride', 'Транспорт', 'mdi:car'],
    ['cafe', 'Рестораны', 'mdi:coffee-outline'],
    ['gifts', 'Товары для дома и повседневных нужд', 'mdi:gift-outline'],
    ['salary', 'Зарплата', 'mdi:cash'],
  ].map(([id, name, icon]) => ({ id, name, icon, type: id === 'salary' ? 'IN' : 'OUT' })),
  accounts: [
    { id: 'card', name: 'Основная карта', currency: 'USD', color: '#328bd8', product: { type: 'bank' } },
    { id: 'save', name: 'Сбережения', currency: 'USD', color: '#11a58e', product: { type: 'savings' } },
    { id: 'cash', name: 'Наличные', currency: 'EUR', color: '#ed8b36', product: { type: 'cash' } },
  ],
  currencyRates: [{ id: 'eur', cur1: 'EUR', cur2: 'USD', rate: 1.2 }],
  operations: [
    ...[1250, 850, 1320, 900, 1650, 1200, 850, 960, 1800, 1270, 1240].flatMap((amount, i) => [
      {
        id: 'in' + i,
        amount,
        categoryId: 'salary',
        accountId: 'card',
        date: new Date(Date.UTC(2023, 2 + i, 1, 12)).toISOString(),
      },
      {
        id: 'out' + i,
        amount: [740, 1030, 890, 1360, 960, 890, 1060, 1160, 990, 1350, 840][i],
        categoryId: 'food',
        accountId: 'card',
        date: new Date(Date.UTC(2023, 2 + i, 15, 12)).toISOString(),
      },
    ]),
    { id: 'saving', categoryId: 'salary', accountId: 'save', amount: 1500, date: '2023-02-01T10:00:00Z' },
    { id: 'cash', categoryId: 'salary', accountId: 'cash', amount: 500, date: '2023-02-01T10:00:00Z' },
    { id: 'in', categoryId: 'salary', accountId: 'card', amount: 850, date: '2024-02-01T00:00:00+03:00' },
    ...['food', 'food', 'home', 'ride', 'cafe', 'gifts'].map((categoryId, i) => ({
      id: 'purchase' + i,
      categoryId,
      accountId: 'card',
      amount: [220, 180, 250, 135, 80, 55][i],
      date: '2024-02-02T23:59:59+03:00',
      comment: ['Супермаркет', 'Рынок', 'Аренда', 'Такси', 'Обед', 'Цветы'][i],
      ...(i === 0
        ? {
            walletAllocation: {
              shares: [
                { walletId: 'home', amount: 110 },
                { walletId: 'daily', amount: 110 },
              ],
            },
          }
        : {}),
    })),
  ],
});
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await importMockDataAsync(page, data);
});
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
test('category slices, detail, wallet selection and month gestures match the list', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/categories');
  const menu = button(page, 'Настройки аналитики');
  await expect(page.getByRole('link', { name: 'Круговая диаграмма' })).toBeHidden();
  await menu.click();
  await page.getByRole('link', { name: 'Круговая диаграмма' }).click();
  await expect(page).toHaveURL(/categories\/chart/);
  const ring = page.getByTestId('RingChart');
  await expect(ring).toContainText('920 USD');
  await expect(ring.locator('path[role=button]')).toHaveCount(5);
  await page.screenshot({ path: info.outputPath('categories-390.png'), animations: 'disabled' });
  await menu.click();
  await expect(page.getByRole('link', { name: 'Круговая диаграмма' })).toHaveAttribute('aria-current', 'page');
  await page.screenshot({ path: info.outputPath('category-menu-390.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(ring.locator('.period')).toHaveText('февраль');
  await expect(ring.locator('.direction > span').first()).toHaveText('Расходы');
  const positions = () =>
    ring
      .locator('.period, .direction, strong')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().top + node.getBoundingClientRect().height / 2),
      );
  const initial = await positions();
  expect(initial).toHaveLength(3);
  expect(initial[0]).toBeLessThan(initial[1]);
  expect(initial[1]).toBeLessThan(initial[2]);
  expect(initial[2] - initial[0]).toBeLessThan(56);
  await expect(ring.locator('.center > :nth-child(2)')).toHaveText('920 USD');
  const box = await ring.boundingBox();
  if (!box) throw new Error('Missing category chart');
  await page.touchscreen.tap(box.x + box.width * 0.9, box.y + box.height / 2);
  await expect(ring.locator('.direction > span').first()).toHaveText('Продукты');
  await expect(ring).toContainText('400 USD');
  await expect(page.getByTestId('TransactionListItem')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'По кошелькам' })).toContainText('110 USD');
  await page.screenshot({ path: info.outputPath('details-390.png'), animations: 'disabled' });
  await expect(button(page, 'Сбросить')).toHaveCount(0);
  expect(await positions()).toEqual(initial);
  await page.touchscreen.tap(box.x + box.width * 0.9, box.y + box.height / 2);
  await expect(ring).toContainText('920 USD');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveClass(/dark-mode/);
  await page.screenshot({ path: info.outputPath('categories-dark-390.png'), animations: 'disabled' });
  await page.emulateMedia({ colorScheme: 'light' });
  const direction = ring.getByRole('combobox');
  await direction.selectOption('IN');
  await expect(ring).toContainText('850 USD');
  await page.screenshot({ path: info.outputPath('category-income-390.png'), animations: 'disabled' });
  await direction.selectOption('OUT');
  const swipe = async (start: number, end: number) => {
    await ring.dispatchEvent('touchstart', { touches: [{ identifier: 1, clientX: start, clientY: 240 }] });
    await ring.dispatchEvent('touchend', { changedTouches: [{ identifier: 1, clientX: end, clientY: 242 }] });
  };
  await swipe(80, 290);
  await expect(ring).toContainText('840 USD');
  await swipe(290, 80);
  await expect(ring).toContainText('920 USD');
  await menu.click();
  await button(page, 'Скрыть суммы').click();
  await expect(ring).toContainText('******');
  await expect(ring).not.toContainText('920');
  await menu.click();
  await button(page, 'Показать суммы').click();
  await menu.click();
  await button(page, 'Фильтр по кошелькам').click();
  await button(page, 'Сбросить все').click();
  await page.getByRole('checkbox', { name: 'Личный' }).check();
  await button(page, 'Применить').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(ring).toContainText('110 USD');
  const foodSector = ring.getByRole('button', { name: /Продукты/ });
  await foodSector.focus();
  await expect(foodSector).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('TransactionListItem')).toContainText('Весь платёж: 220 USD');
  await direction.selectOption('OUT');
  await expect(page.getByTestId('TransactionListItem')).toHaveCount(0);
  await menu.click();
  await page.getByRole('link', { name: 'Список', exact: true }).click();
  await expect(page.locator('li[data-id=food] .amount')).toHaveText('-110 USD');
  await menu.click();
  await page.getByRole('link', { name: 'Круговая диаграмма' }).click();
  await expect(ring).toContainText('110 USD');
  await button(page, 'Следующий месяц').click();
  await expect(page.getByText('Нет операций за этот период')).toBeVisible();
  await button(page, 'Предыдущий месяц').click();
  await expect(ring).toContainText('110 USD');
});
test('wallet distribution survives a return without a participant and only keyboard focus gets a ring', async ({
  page,
}, info) => {
  const menu = button(page, 'Настройки аналитики');
  const filter = page.getByRole('button', { name: /Фильтр по кошелькам/ });
  const distribution = page.getByRole('checkbox', { name: 'Распределение по кошелькам' });
  const food = page.locator('li[data-id=food]');
  const bars = food.locator('.wallet-distribution');
  const apply = button(page, 'Применить');
  const openFilter = async () => {
    await menu.tap();
    await filter.tap();
    await expect(distribution).toBeVisible();
  };

  await openPathAsync(page, '/analytics/categories');
  await menu.tap();
  await page.getByRole('link', { name: 'Круговая диаграмма' }).tap();
  await expect(page.getByTestId('RingChart')).toBeVisible();
  await expect(bars).toBeVisible();
  await openFilter();
  await expect(distribution).toBeChecked();
  await distribution.uncheck();
  await apply.tap();
  await expect(bars).toHaveCount(0);
  const originalHeight = await food.evaluate((row) => row.getBoundingClientRect().height);
  await openFilter();
  await distribution.check();
  await apply.tap();
  await expect(bars).toBeVisible();
  const gap = await bars.evaluate((bar) => {
    const name = bar.closest('li')?.querySelector('.category > span:last-child');
    if (!name) throw new Error('Missing category name');
    return bar.getBoundingClientRect().top - name.getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(2);
  expect(await food.evaluate((row) => row.getBoundingClientRect().height)).toBeCloseTo(originalHeight);
  await expect(menu).toHaveCSS('outline-style', 'none');
  await page.screenshot({ path: info.outputPath('wallet-applied-390.png'), animations: 'disabled' });

  await page.locator('.navigation-back-button a').tap();
  await page.getByRole('link', { name: 'По категориям', exact: true }).tap();
  await expect(bars).toBeVisible();
  await page.reload();
  await expect(bars).toBeVisible();
  await openFilter();
  await expect(distribution).toBeChecked();
  await page.screenshot({ path: info.outputPath('wallet-restored-390.png'), animations: 'disabled' });
  await distribution.uncheck();
  await button(page, 'Отмена').tap();
  await expect(bars).toBeVisible();
  await expect(menu).toHaveCSS('outline-style', 'none');

  await menu.press('Enter');
  await filter.press('Enter');
  await expect(distribution).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).not.toHaveCSS('outline-style', 'none');

  await openFilter();
  const clear = button(page, 'Сбросить все');
  await clear.tap();
  await expect(clear).toBeDisabled();
  await expect(distribution).toBeChecked();
  await page.getByRole('checkbox', { name: 'Личный', exact: true }).check();
  await apply.tap();
  await expect(food.locator('.amount')).toHaveText('-110 USD');
  await openPathAsync(page, '/analytics/categories');
  await expect(food.locator('.amount')).toHaveText('-110 USD');
  await expect(bars).toHaveCount(0);
  await openFilter();
  await expect(distribution).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Личный', exact: true })).toBeChecked();
  await button(page, 'Выбрать все').tap();
  await distribution.uncheck();
  await apply.tap();
  await page.reload();
  await expect(food.locator('.amount')).toHaveText('-400 USD');
  await expect(bars).toHaveCount(0);
  await openFilter();
  await expect(distribution).not.toBeChecked();
});

test('the category list folds around the selected row and expands in place', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openPathAsync(page, '/analytics/categories/chart');
  const list = page.locator('.summary-by-categories .list');
  const rows = list.locator('li');
  const selected = list.locator('li[data-id=cafe] button[aria-expanded]');
  await expect(rows).toHaveCount(5);
  const height = () => list.evaluate((node) => Math.round(node.getBoundingClientRect().height));
  const expanded = await height();
  const toggle = () =>
    selected.evaluate(async (button) => {
      const list = button.closest('ul');
      if (!list || !(button instanceof HTMLButtonElement)) throw new Error('Missing category button');
      const sizes = [list.offsetHeight];
      button.click();
      // Observe the actual row heights, including the first frame after the DOM update.
      do {
        await new Promise(requestAnimationFrame);
        sizes.push(list.offsetHeight);
      } while (list.getAnimations({ subtree: true }).length && sizes.length < 120);
      return sizes;
    });
  const folding = await toggle();
  await expect(rows).toHaveCount(1);
  await expect(selected).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('TransactionListItem')).toHaveCount(1);
  const collapsed = await height();
  expect(collapsed).toBeLessThan(expanded / 2);
  expect(folding.some((value) => value > collapsed + 2 && value < expanded - 2)).toBe(true);
  await page.screenshot({ path: info.outputPath('folded-390.png'), animations: 'disabled' });
  const unfolding = await toggle();
  await expect(rows).toHaveCount(5);
  await expect.poll(height).toBe(expanded);
  expect(unfolding.some((value) => value > collapsed + 2 && value < expanded - 2)).toBe(true);
  await expect(rows).toHaveText([/Продукты/, /Жильё/, /Транспорт/, /Рестораны/, /Товары/]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByTestId('RingChart').locator('path[data-id=cafe]').press('Enter');
  await expect(rows).toHaveCount(1);
  expect(await height()).toBe(collapsed);
  await selected.press('Enter');
  expect(await height()).toBe(expanded);
});

test('month transitions morph sectors, accept rapid reversals and respect reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openPathAsync(page, '/analytics/categories/chart');
  const ring = page.getByTestId('RingChart');
  const next = button(page, 'Следующий месяц');
  const previous = button(page, 'Предыдущий месяц');
  const food = ring.locator('path[data-id=food]');
  const original = await food.getAttribute('d');
  // Count actual SVG updates without depending on the browser frame rate.
  await food.evaluate((path) => {
    const observer = new MutationObserver(() => {
      path.setAttribute('data-frames', String(Number(path.getAttribute('data-frames')) + 1));
    });
    observer.observe(path, { attributes: true, attributeFilter: ['d'] });
  });
  await previous.click();
  await expect(ring).toContainText('840 USD');
  await expect(ring.locator('path[role=button]')).toHaveCount(1);
  expect(Number(await food.getAttribute('data-frames'))).toBeGreaterThan(1);
  await next.click();
  await expect(ring).toContainText('920 USD');
  await expect(food).toHaveAttribute('d', String(original));
  await next.click();
  await expect(page.getByText('Нет операций за этот период')).toBeVisible();
  await previous.click();
  await expect(ring).toContainText('920 USD');
  await expect(ring).not.toHaveClass(/animating/);
  await expect(food).toHaveAttribute('d', String(original));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await next.click();
  await expect(page.getByText('Нет операций за этот период')).toBeVisible();
  await expect(ring).not.toHaveClass(/animating/);
  await expect(ring.locator('path[role=button]')).toHaveCount(0);
  await previous.click();
  await expect(food).toHaveAttribute('d', String(original));
});

test('the period inside the chart opens the custom interval and restores month navigation', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/categories/chart');
  const ring = page.getByTestId('RingChart');
  await button(page, 'Предыдущий месяц').click();
  await button(page, 'Предыдущий месяц').click();
  await expect(ring.locator('.period')).toHaveText('декабрь 2023');
  await page.screenshot({ path: info.outputPath('category-year-390.png'), animations: 'disabled' });
  await button(page, 'Следующий месяц').click();
  await button(page, 'Следующий месяц').click();
  await ring.getByRole('button', { name: 'февраль', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Период' });
  await dialog.getByRole('button', { name: 'Произвольный' }).click();
  await dialog.locator('input[type=date]').last().fill('2024-02-02');
  await button(page, 'Сохранить').click();
  await expect(ring).toContainText('920 USD');
  await expect(button(page, 'Следующий месяц')).toHaveCount(0);
  await expect(ring.locator('.period')).toContainText('02.02.2024');
  await expect(dialog).toBeHidden();
  await page.screenshot({ path: info.outputPath('category-period-390.png'), animations: 'disabled' });
  await ring.locator('.period').click();
  await page.getByText('По месяцам', { exact: true }).click();
  await button(page, 'Сохранить').click();
  await expect(button(page, 'Следующий месяц')).toBeVisible();
  await expect(ring.locator('.period')).toHaveText('февраль');
});
test('analytics remembers account and category views independently on this device', async ({ page }, info) => {
  const ring = page.getByTestId('RingChart');
  const categories = page.getByRole('link', { name: 'По категориям', exact: true });
  const accounts = page.getByRole('link', { name: 'Список счетов', exact: true });
  const back = page.locator('.navigation-back-button a');
  const selectCategoryView = async (label: string) => {
    await button(page, 'Настройки аналитики').click();
    await page.getByRole('link', { name: label, exact: true }).click();
  };

  await openPathAsync(page, '/analytics');
  await expect(categories).toHaveAttribute('href', '/analytics/categories/chart');
  await accounts.click();
  await expect(ring).toBeVisible();
  await page.reload();
  await expect(ring).toContainText('4 050 USD');
  await page.screenshot({ path: info.outputPath('remembered-accounts-390.png'), animations: 'disabled' });
  await back.click();
  await expect(categories).toHaveAttribute('href', '/analytics/categories/chart');
  await categories.click();
  await expect(ring).toBeVisible();
  await expect(page.locator('li[data-id=food] .wallet-distribution')).toBeVisible();
  await back.click();
  await accounts.click();
  await button(page, 'Полоска').click();
  await expect(page.locator('div.chart')).toBeVisible();
  await back.click();
  await expect(categories).toBeVisible();
  await page.reload();
  await expect(categories).toHaveAttribute('href', '/analytics/categories/chart');
  await categories.click();
  await expect(ring).toContainText('920 USD');
  await page.screenshot({ path: info.outputPath('remembered-categories-390.png'), animations: 'disabled' });
  await back.click();
  await accounts.click();
  await expect(page.locator('div.chart')).toBeVisible();
  await back.click();
  await categories.click();
  await selectCategoryView('Список');
  await expect(page).toHaveURL(/analytics\/categories$/);
  await openPathAsync(page, '/analytics/categories/chart');
  await expect(ring).toBeVisible();
  await back.click();
  await expect(categories).toBeVisible();
  await page.reload();
  await expect(categories).toHaveAttribute('href', '/analytics/categories');
  await categories.click();
  await expect(button(page, 'Настройки аналитики')).toBeVisible();
  await expect(ring).toHaveCount(0);
  await selectCategoryView('Круговая диаграмма');
  await expect(ring).toBeVisible();
  await back.click();
  await expect(categories).toHaveAttribute('href', '/analytics/categories/chart');
  await accounts.click();
  await expect(page.locator('div.chart')).toBeVisible();
});

test('wallet outline preview uses wallet colors and follows both appearance switches', async ({ page }, info) => {
  await openPathAsync(page, '/settings/appearance');
  const preview = page.getByTestId('WalletOutlinePreview');
  const rings = preview.getByTestId('OperationWalletRing');
  const toggle = button(page, 'Обводка значков операций цветами кошельков');
  await expect(page.getByText('В списках и формах на этом устройстве.', { exact: true })).toBeVisible();
  await expect(rings).toHaveCount(4);
  const split = await rings.nth(1).evaluate((el) => el.getAttribute('style'));
  expect(split).toContain('50%');
  expect(split).toMatch(/#199f83|rgb\(25, 159, 131\)/);
  expect(split).toMatch(/#358adb|rgb\(53, 138, 219\)/);
  await page.screenshot({ path: info.outputPath('wallet-preview-390.png'), animations: 'disabled' });
  await toggle.click();
  await expect(rings).toHaveCount(0);
  await page.reload();
  await expect(preview).toBeVisible();
  await expect(rings).toHaveCount(0);
  await expect(preview.locator(':scope > span')).toHaveCount(4);
  await page.screenshot({ path: info.outputPath('wallet-preview-off-390.png'), animations: 'disabled' });
  await toggle.click();
  await button(page, 'Цветные значки категорий').click();
  await expect(rings).toHaveCount(4);
  await expect(preview.locator(':scope > span').first()).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.screenshot({ path: info.outputPath('wallet-preview-colors-390.png'), animations: 'disabled' });
});

test('account chart follows the grouping and returns to the original bar', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/accounts');
  const ring = page.getByTestId('RingChart');
  await expect(ring.locator('path[role=button]')).toHaveCount(3);
  await expect(ring.locator('.name')).toHaveCount(0);
  await ring.getByRole('button', { name: /Сбережения/ }).press('Enter');
  await expect(ring.locator('.name')).toHaveText('Сбережения');
  await expect(ring).toContainText('1 500 USD');
  await expect(page.locator('tr.highlight')).toContainText('Сбережения');
  await button(page, 'Скрыть суммы').click();
  await expect(ring).toContainText('******');
  await button(page, 'Показать суммы').click();
  await page.getByTestId('SelectGrouping').click();
  await page.getByTestId('GroupingPicker').getByRole('button', { name: 'По валюте', exact: true }).click();
  await expect(page.getByTestId('GroupingPicker')).not.toBeVisible();
  await expect(ring.locator('[data-layer=group]')).toHaveCount(2);
  await expect(ring.locator('[data-layer=account]')).toHaveCount(3);
  await page.screenshot({ path: info.outputPath('grouped-390.png'), animations: 'disabled' });
  await ring.getByRole('button', { name: /Сбережения/ }).press('Enter');
  await expect(ring).toContainText('1 500 USD');
  await expect(page.locator('tr.highlight')).toContainText('Сбережения');
  await expect(ring.locator('[data-layer=group]:not(.muted)')).toHaveAccessibleName(/USD/);
  await button(page, 'Скрыть суммы').click();
  await expect(ring).toContainText('******');
  await button(page, 'Показать суммы').click();
  await ring.getByRole('button', { name: /EUR/ }).press('Space');
  await expect(ring).toContainText('600 USD');
  await page.getByTestId('RingChart').locator('[aria-pressed=true]').blur();
  await page.screenshot({ path: info.outputPath('accounts-390.png'), animations: 'disabled' });
  await button(page, 'Полоска').click();
  await expect(page.locator('.chart')).toHaveCount(2);
  await page.screenshot({ path: info.outputPath('strip-390.png'), animations: 'disabled' });
});
test('account chart with an overdraft keeps only the amount and leaves the full total in the table', async ({
  page,
}, info) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts: [{ id: 'overdraft', name: 'Кредитная карта', currency: 'USD' }],
      operations: [
        { id: 'expense', accountId: 'overdraft', categoryId: 'food', amount: 100, date: '2024-02-01T12:00:00Z' },
      ],
    }),
  );
  await openPathAsync(page, '/analytics/accounts');
  const ring = page.getByTestId('RingChart');
  await expect(ring.getByRole('group', { name: 'Положительные остатки' })).toBeVisible();
  await expect(ring.locator('.name')).toHaveCount(0);
  await expect(page.locator('.account-ring p')).toHaveCount(0);
  const amount = await ring.locator('strong').innerText();
  const total = await page.locator('tfoot td').nth(2).innerText();
  expect(Number(amount.replace(/\s|USD/g, ''))).toBe(Number(total.replace(/\s/g, '')) + 100);
  await page.screenshot({ path: info.outputPath('accounts-overdraft-390.png'), animations: 'disabled' });
});

for (const path of ['balance', 'income-expenses'])
  test(path + ' supports arbitrary inclusive dates and reset', async ({ page }, info) => {
    await openPathAsync(page, '/analytics/' + path);
    const picker = page.getByTestId('PeriodPicker');
    const apply = button(page, 'Применить');
    if (path === 'income-expenses') {
      const back = await page.locator('.navigation-back-button a').boundingBox();
      const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
      if (!back || !heading) throw new Error('Missing chart header');
      expect(heading.x - back.x - back.width).toBeGreaterThanOrEqual(8);
      const chart = page.locator('.chart-container');
      await expect(chart).toHaveAttribute('data-mode', 'line');
      await button(page, 'Показать столбики').click();
      await expect(chart).toHaveAttribute('data-mode', 'bar');
      await page.waitForTimeout(1100);
      await page.screenshot({ path: info.outputPath('comparison-390.png'), animations: 'disabled' });
      await button(page, 'Показать результат').click();
      await expect(chart).toHaveAttribute('data-mode', 'net');
      await page.waitForTimeout(1100);
      await page.screenshot({ path: info.outputPath('result-390.png'), animations: 'disabled' });
      await button(page, 'Скрыть суммы').click();
      await button(page, 'Показать линии').click();
      await expect(chart).toHaveAttribute('data-mode', 'line');
      await expect(page.locator('.summary')).toContainText('******');
      await button(page, 'Показать суммы').click();
      await page.waitForTimeout(1100);
      await page.screenshot({ path: info.outputPath('lines-390.png'), animations: 'disabled' });
    }
    if (path === 'balance') {
      await page.waitForTimeout(1050);
      await page.screenshot({ path: info.outputPath('monthly-390.png'), animations: 'disabled' });
    }
    await picker.click();
    const dialog = page.getByRole('dialog', { name: 'Период' });
    await expect(dialog.getByRole('heading')).toBeFocused();
    for (const width of [390, 320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await expect.poll(() => dialog.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
      const fields = await dialog.locator('input[type=date]').evaluateAll((nodes) =>
        nodes.every((node) => {
          const bounds = node.getBoundingClientRect();
          const parent = node.parentElement?.getBoundingClientRect();
          return parent && bounds.right <= parent.right + 1 && bounds.left >= parent.left - 1;
        }),
      );
      expect(fields).toBe(true);
    }
    if (path === 'balance')
      await page.screenshot({ path: info.outputPath('period-open-390.png'), animations: 'disabled' });
    await page.locator('input[name=from]').fill('2024-02-02');
    await page.locator('input[name=to]').fill('2024-02-01');
    await expect(apply).toBeDisabled();
    await page.locator('input[name=to]').fill('2024-02-02');
    await apply.click();
    await expect(picker).toContainText('02.02.2024');
    if (path === 'income-expenses') await expect(page.locator('.summary')).toContainText('-920 USD');
    await picker.click();
    await page.locator('input[name=from]').fill('2023-10-19');
    await page.locator('input[name=to]').fill('2024-02-02');
    await page.locator('input[name=to]').blur();
    if (path === 'balance') await page.screenshot({ path: info.outputPath('period-390.png'), animations: 'disabled' });
    await apply.click();
    await expect(picker).toContainText('19.10.2023 – 02.02.2024');
    await expect(page.locator('canvas')).toBeVisible();
    await page.waitForTimeout(1050);
    await page.screenshot({ path: info.outputPath(path + '-390.png'), animations: 'disabled' });
    await picker.click();
    await button(page, '6 мес.').click();
    await apply.click();
    await expect(picker).toHaveText('6 мес.');
  });

test('category names use the space between the badge and the amount', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/categories/chart');
  const list = page.locator('.summary-by-categories');
  const names = list.locator('.category > span:last-child');
  await expect(names).toHaveCount(5);
  await page.screenshot({ path: info.outputPath('category-names-390.png'), animations: 'disabled' });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const name of await names.all()) {
      const row = await name.evaluate((label) => {
        const button = label.closest('button');
        const amount = button?.querySelector('.category-values')?.getBoundingClientRect();
        if (!button || !amount) throw new Error('Missing category amount');
        const text = label.getBoundingClientRect();
        return {
          longName: button.closest('li')?.dataset.id === 'gifts',
          sameLine:
            Math.abs(
              (button.querySelector('.amount')?.getBoundingClientRect().top ?? 0) -
                (button.querySelector('.percentage')?.getBoundingClientRect().top ?? 0),
            ) < 4,
          gap: amount.left - text.right,
          clipped: label.scrollWidth > label.clientWidth,
          overflow: amount.right > button.getBoundingClientRect().right + 1,
        };
      });
      expect(row.sameLine).toBe(true);
      expect(row.gap).toBeGreaterThan(0);
      expect(row.gap).toBeLessThan(12);
      expect(row.overflow).toBe(false);
      expect(row.clipped).toBe(row.longName);
    }
  }
});

test('category colors are saved, shared across analytics and resettable', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/categories/chart');
  const sector = page.getByTestId('RingChart').locator('path[data-id=food]');
  const automatic = await sector.getAttribute('stroke');
  const toggle = button(page, 'Цветные значки категорий');
  const toggleColors = async (enabled: boolean) => {
    await toggle.click();
    // A hard navigation can interrupt the IndexedDB write after the switch already changed.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const request = indexedDB.open('mk-2');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
          const read = db.transaction('globalSettings').objectStore('globalSettings').get('global');
          db.close();
          return new Promise<boolean>((resolve, reject) => {
            read.onsuccess = () => resolve(read.result?.showCategoryColors);
            read.onerror = () => reject(read.error);
          });
        }),
      )
      .toBe(enabled);
  };
  await openPathAsync(page, '/settings/appearance');
  await toggleColors(true);
  await openPathAsync(page, '/categories');
  const food = button(page, 'Продукты');
  const editor = page.getByTestId('CategoryForm');
  const save = editor.locator('button[type=submit]');
  await food.click();
  const colors = editor.locator('.color-picker');
  const code = editor.locator('input[name=category-color-code]');
  await expect(code).toHaveValue(String(automatic));
  await expect(colors).toHaveAttribute('aria-expanded', 'false');
  await expect(editor.locator('.swatch')).toHaveCount(0);
  await page.waitForTimeout(330);
  await page.screenshot({ path: info.outputPath('compact-color-390.png'), animations: 'disabled' });
  await code.fill('#12');
  await save.click();
  await expect(editor).toBeVisible();
  await code.fill('#12abCD');
  await expect(colors.locator('.sample')).toHaveCSS('background-color', 'rgb(18, 171, 205)');
  await colors.click();
  await expect(editor.locator('.previews')).toHaveCount(0);
  const alignment = await editor.evaluate((form) => {
    const swatch = form.querySelector('.swatch');
    const header = form.querySelector('.color-heading');
    if (!swatch || !header) throw new Error('Missing palette');
    const inset = (swatch.getBoundingClientRect().width - parseFloat(getComputedStyle(swatch, '::before').width)) / 2;
    const rect = header.getBoundingClientRect();
    const left = header.querySelector('.picker')?.getBoundingClientRect().left ?? 0;
    const right = header.querySelector('.auto')?.getBoundingClientRect().right ?? 0;
    return [left - rect.left - inset, rect.right - right - inset];
  });
  expect(alignment.every((delta) => Math.abs(delta) < 1)).toBe(true);
  await editor.locator('button[aria-label="#df5576"]').click();
  await expect(code).toHaveValue('#df5576');
  await expect(editor.locator('.swatch')).toHaveCount(24);
  await expect(colors.locator('.sample')).toHaveCSS('background-color', 'rgb(223, 85, 118)');
  await page.screenshot({ path: info.outputPath('color-390.png'), animations: 'disabled' });
  await editor.locator('input[type=color]').fill('#ffe36a');
  await expect(colors.locator('.sample')).toHaveCSS('background-color', 'rgb(255, 227, 106)');
  await save.click();
  await expect(editor).toHaveCount(0);
  await openPathAsync(page, '/settings/appearance');
  await toggleColors(false);
  await openPathAsync(page, '/categories');
  await expect(food.locator('.circle')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await food.click();
  await expect(editor).toBeVisible();
  await expect(code).toHaveCount(0);
  await expect(colors).toHaveCount(0);
  await page.waitForTimeout(330);
  await page.screenshot({ path: info.outputPath('category-neutral-390.png'), animations: 'disabled' });
  await save.click();
  await expect(editor).toHaveCount(0);
  await openPathAsync(page, '/settings');
  const about = page.locator('.list-group').filter({ hasText: 'О приложении' });
  await expect(about.getByRole('link')).toHaveCount(4);
  await expect(page.getByText('UI Kit', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Сообщить о проблеме', { exact: true })).toHaveCount(1);
  await expect(page.getByText('Инструменты отладки', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('settings-390.png'), animations: 'disabled' });
  await page.locator('.build-info').scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('about-390.png'), animations: 'disabled' });
  await page.getByRole('link', { name: 'Внешний вид' }).click();
  await expect(toggle).toBeVisible();
  await page.screenshot({ path: info.outputPath('appearance-390.png'), animations: 'disabled' });
  await toggleColors(true);
  await expect(page.locator('.preview > span[data-id=food]')).toHaveCSS('background-color', 'rgb(255, 227, 106)');
  await page.screenshot({ path: info.outputPath('appearance-on-390.png'), animations: 'disabled' });
  await openPathAsync(page, '/categories');
  await expect(food.locator('.circle')).toHaveCSS('background-color', 'rgb(255, 227, 106)');
  await openPathAsync(page, '/analytics');
  await expect(page.locator('.category-legend li').filter({ hasText: 'Продукты' }).locator('.color')).toHaveCSS(
    'background-color',
    'rgb(255, 227, 106)',
  );
  await openPathAsync(page, '/analytics/categories/chart');
  await expect(sector).toHaveAttribute('stroke', '#ffe36a');
  const badge = page.locator('li[data-id=food] .badge');
  await expect(badge).toHaveCSS('background-color', 'rgb(255, 227, 106)');
  await expect(badge).toHaveCSS('color', 'rgb(0, 0, 0)');
  await page.screenshot({ path: info.outputPath('color-chart-390.png'), animations: 'disabled' });
  await openPathAsync(page, '/settings/import-export');
  await page.getByTestId('ShowExportTextAreaButton').click();
  const snapshot = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(snapshot.categories).toContainEqual(expect.objectContaining({ id: 'food', color: '#ffe36a' }));
  await openPathAsync(page, '/categories');
  await food.click();
  await colors.click();
  await editor.locator('.auto').click();
  await expect(code).toHaveValue(String(automatic));
  await save.click();
  await expect(editor).toHaveCount(0);
  await openPathAsync(page, '/analytics/categories/chart');
  await expect(sector).toHaveAttribute('stroke', String(automatic));
  await openPathAsync(page, '/categories?action=create');
  await editor.locator('input[list=categories]').fill('Спорт');
  await colors.click();
  await editor.locator('button[aria-label="#8666d8"]').click();
  await save.click();
  await expect(button(page, 'Спорт').locator('.circle')).toHaveCSS('background-color', 'rgb(134, 102, 216)');
});

test('chart colors open from badges and the menu and keep the selected slice', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/categories/chart');
  const chart = page.getByTestId('RingChart');
  const dialog = page.getByRole('dialog', { name: 'Цвета категорий' });
  const badge = page.locator('li[data-id=home] .badge');
  const sector = chart.locator('path[data-id=home]');
  const original = await sector.getAttribute('stroke');
  await expect(badge).toHaveCSS('color', 'rgb(255, 255, 255)');
  await badge.click();
  const selector = dialog.getByRole('combobox');
  await expect(selector).toHaveValue('home');
  await dialog.locator('[aria-label="#328bd8"]').click();
  await expect(dialog.locator('.previews')).toHaveCount(0);
  await expect(dialog.locator('input[type=color]')).toHaveValue('#328bd8');
  await page.waitForTimeout(330);
  await page.screenshot({ path: info.outputPath('chart-palette-390.png'), animations: 'disabled' });
  await button(page, 'Отмена').click();
  await expect(dialog).toHaveCount(0);
  await expect(sector).toHaveAttribute('stroke', String(original));
  await page.locator('li[data-id=home] .category').click();
  await expect(chart).toContainText('250 USD');
  await button(page, 'Настройки аналитики').click();
  await button(page, 'Цвета категорий').click();
  await expect(selector).toHaveValue('home');
  await dialog.locator('[aria-label="#328bd8"]').click();
  await selector.selectOption('food');
  await dialog.locator('input[type=color]').fill('#ffe36a');
  await selector.selectOption('home');
  await expect(dialog.locator('[aria-label="#328bd8"]')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Сохранить').click();
  await expect(dialog).toHaveCount(0);
  await expect(chart).toContainText('250 USD');
  await expect(sector).toHaveAttribute('stroke', '#328bd8');
  await expect(chart.locator('path[data-id=food]')).toHaveAttribute('stroke', '#ffe36a');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('li[data-id=food] .badge')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(sector).toHaveAttribute('stroke', '#328bd8');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveClass(/dark-mode/);
  await expect(badge).toHaveCSS('color', 'rgb(255, 255, 255)');
  await badge.click();
  await expect(dialog.locator('.auto')).toBeVisible();
  await page.waitForTimeout(330);
  await page.screenshot({ path: info.outputPath('palette-dark-390.png'), animations: 'disabled' });
  await dialog.locator('.auto').click();
  await button(page, 'Сохранить').click();
  await expect(sector).toHaveAttribute('stroke', String(original));
});

test('one-month balance uses the full width for horizontal dates', async ({ page }, info) => {
  await page.clock.setSystemTime('2024-02-22T10:15:00Z');
  await openPathAsync(page, '/analytics/balance');
  const picker = page.getByTestId('PeriodPicker');
  await picker.click();
  await button(page, '1 мес.').click();
  await button(page, 'Применить').click();
  await expect(picker).toHaveText('1 мес.');
  await expect(page.locator('.modal-background')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('one-month-390.png'), animations: 'disabled' });
  await button(page, 'Скрыть суммы').click();
  await page.screenshot({ path: info.outputPath('one-month-hidden-390.png'), animations: 'disabled' });
});

test('multi-year balance keeps the first horizontal month label inside the plot', async ({ page }, info) => {
  await openPathAsync(page, '/analytics/balance');
  await button(page, 'Скрыть суммы').click();
  await page.getByTestId('PeriodPicker').click();
  await page.locator('input[name=from]').fill('2023-01-01');
  await page.locator('input[name=to]').fill('2026-12-21');
  await button(page, 'Применить').click();
  await expect(page.getByTestId('PeriodPicker')).toContainText('01.01.2023');
  await page.waitForTimeout(1100);
  await page.screenshot({ path: info.outputPath('long-period-390.png'), animations: 'disabled' });
});
