import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';

test('shows wallet shares by default and remembers each participant’s filter', async ({ page }, testInfo) => {
  test.setTimeout(60000);
  const travelName = 'Резерв на поездки';
  const menu = page.getByRole('button', { name: 'Analytics settings' });
  const filter = page.getByRole('button', { name: 'Filter by wallets' });
  await page.goto('/analytics/categories', { waitUntil: 'networkidle' });
  await menu.click();
  await expect(page.getByRole('button', { name: 'Hide amounts' })).toBeVisible();
  await expect(filter).toHaveCount(0);

  await importMockDataAsync(
    page,
    JSON.stringify({
      walletsEnabled: true,
      participants: [
        { id: 'alex', name: 'Alex' },
        { id: 'maria', name: 'Maria' },
      ],
      virtualWallets: [
        { id: 'travel', name: travelName },
        { id: 'home', name: 'Home', color: '#208060' },
      ],
      accounts: [{ id: 'card', name: 'Card', currency: 'USD' }],
      categories: [
        { id: 'food', name: 'Groceries', type: 'OUT', icon: 'mdi:cart-outline' },
        { id: 'transport', name: 'Transport', type: 'OUT', icon: 'mdi:train' },
        { id: 'income', name: 'Salary', type: 'IN', icon: 'mdi:cash' },
      ],
      operations: [
        {
          id: 'market',
          categoryId: 'food',
          amount: 100,
          comment: 'Market',
          walletAllocation: {
            shares: [
              { walletId: 'travel', amount: 60 },
              { walletId: 'home', amount: 20 },
            ],
          },
        },
        { id: 'large-shop', categoryId: 'food', amount: 100, comment: 'Weekly shop' },
        {
          id: 'train',
          categoryId: 'transport',
          amount: 75,
          comment: 'Train',
          walletAllocation: {
            shares: [
              { walletId: 'travel', amount: 50 },
              { walletId: 'home', amount: 25 },
            ],
          },
        },
        {
          id: 'salary',
          categoryId: 'income',
          amount: 300,
          walletAllocation: { shares: [{ walletId: 'home', amount: 300 }] },
        },
      ].map((operation) => ({ accountId: 'card', date: '2024-02-02T09:00:00Z', ...operation })),
    }),
  );
  await page.goto('/wallets/edit?id=travel', { waitUntil: 'networkidle' });
  const walletForm = page.getByTestId('WalletForm');
  const color = walletForm.getByLabel('Color', { exact: true });
  const iconButton = walletForm.getByTestId('WalletIconButton');
  const iconBackground = iconButton.locator('.circle');
  const name = walletForm.locator('[name=wallet-name]');
  expect(await iconButton.evaluate((node) => node.getBoundingClientRect().right)).toBeLessThan(
    await name.evaluate((node) => node.getBoundingClientRect().left),
  );
  await iconButton.click();
  await page.getByTestId('WalletIconPicker').getByRole('button', { name: 'mdi:airplane', exact: true }).click();
  await color.fill('blue');
  expect(await color.evaluate((input: HTMLInputElement) => input.validity.patternMismatch)).toBe(true);
  await color.fill('#b84082');
  await expect(iconBackground).toHaveCSS('background-color', 'rgb(184, 64, 130)');
  await page.screenshot({ path: testInfo.outputPath('wallet-color-settings-390px.png'), animations: 'disabled' });
  await walletForm.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(walletForm).toHaveCount(0);
  const travelCard = page.getByTestId('WalletCard').and(page.locator('[data-id=travel]'));
  await expect(travelCard.getByTestId('WalletIcon')).toHaveCSS('background-color', 'rgb(184, 64, 130)');
  await page.screenshot({ path: testInfo.outputPath('wallet-colored-icon-390px.png'), animations: 'disabled' });

  async function viewCategoriesAs(id: string) {
    await page.goto('/settings/participants', { waitUntil: 'networkidle' });
    const picker = page.getByTestId('ParticipantPicker');
    await picker.selectOption(id);
    await expect(picker).toBeEnabled();
    await page.goto('/analytics/categories', { waitUntil: 'networkidle' });
  }
  await viewCategoriesAs('alex');
  const groceries = page.locator('li[data-id=food]');
  const bar = groceries.getByRole('img', { name: new RegExp(travelName) });
  const dialog = page.getByRole('dialog', { name: 'Filter by wallets' });
  const heading = dialog.getByRole('heading', { name: 'Filter by wallets' });
  const apply = dialog.getByRole('button', { name: 'Apply' });
  const all = dialog.getByRole('button', { name: 'Select all' });
  const clear = dialog.getByRole('button', { name: 'Clear selection' });
  const distribution = dialog.getByRole('checkbox', { name: 'Wallet distribution', exact: true });

  await expect(groceries).toContainText('-200 USD');
  await expect(bar).toBeVisible();
  await menu.click();
  await filter.click();
  await expect(all).toBeDisabled();
  await expect(heading).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('wallet-filter-initial-focus-390px.png'), animations: 'disabled' });
  await page.keyboard.press('Tab');
  await expect(clear).toBeFocused();
  await expect(clear).toHaveCSS('outline-style', 'solid');
  await expect(dialog.getByRole('listitem').filter({ hasText: travelName }).locator('.swatch')).toHaveCSS(
    'background-color',
    'rgb(184, 64, 130)',
  );
  await expect(distribution).toBeChecked();
  await page.screenshot({ path: testInfo.outputPath('category-wallet-filter-390px.png'), animations: 'disabled' });
  await apply.click();
  await expect(bar).toHaveAccessibleName(`Home 10%, ${travelName} 30%, Unallocated 60%`);
  await expect(bar.locator('span').nth(0)).toHaveCSS('background-color', 'rgb(32, 128, 96)');
  await expect(bar.locator('span').nth(1)).toHaveCSS('background-color', 'rgb(184, 64, 130)');
  const gap = await bar.evaluate(
    (node) => node.getBoundingClientRect().top - (node.previousElementSibling?.getBoundingClientRect().bottom ?? 0),
  );
  expect(gap).toBeCloseTo(0);
  const segmentRatios = await bar.evaluate((node) =>
    Array.from(node.children, (segment) => segment.getBoundingClientRect().width / node.getBoundingClientRect().width),
  );
  expect(segmentRatios).toHaveLength(3);
  expect(segmentRatios[0]).toBeCloseTo(0.1, 2);
  expect(segmentRatios[1]).toBeCloseTo(0.3, 2);
  expect(segmentRatios[2]).toBeCloseTo(0.6, 2);
  await page.screenshot({
    path: testInfo.outputPath('category-wallet-distribution-390px.png'),
    animations: 'disabled',
  });

  await menu.click();
  await filter.click();
  await clear.click();
  await expect(dialog.getByRole('checkbox', { name: travelName, exact: true })).not.toBeChecked();
  await apply.click();
  await expect(page.getByText('No wallets selected')).toBeVisible();
  await expect(groceries).toHaveCount(0);

  await menu.click();
  await filter.click();
  await dialog.getByRole('checkbox', { name: travelName, exact: true }).check();
  await apply.click();
  await expect(groceries).toContainText('-60 USD');
  await expect(page.locator('li[data-id=transport]')).toContainText('-50 USD');
  await expect(page.locator('li[data-id=income]')).toHaveCount(0);
  await expect(groceries.getByRole('img')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('category-single-wallet-390px.png'), animations: 'disabled' });

  await page.reload({ waitUntil: 'networkidle' });
  await expect(groceries).toContainText('-60 USD');
  await menu.press('Enter');
  await filter.press('Enter');
  await expect(heading).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(all).toBeFocused();
  await expect(distribution).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: travelName, exact: true })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Home', exact: true })).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();

  await viewCategoriesAs('maria');
  await expect(groceries).toContainText('-200 USD');
  await menu.click();
  await filter.click();
  await expect(distribution).toBeChecked();
  await expect(all).toBeDisabled();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await viewCategoriesAs('alex');
  await expect(groceries).toContainText('-60 USD');
  await groceries.getByRole('button').click();
  const comments = page.getByRole('region', { name: 'By comment' });
  const wallets = page.getByRole('region', { name: 'By wallet' });
  await expect(comments.getByRole('listitem')).toHaveCount(1);
  await expect(comments.getByRole('listitem')).toContainText('Market -60 USD');
  await expect(wallets.getByRole('listitem')).toHaveCount(1);
  await expect(wallets.getByRole('listitem')).toContainText(`${travelName} -60 USD 100%`);
  const market = page.getByTestId('TransactionListItem').filter({ hasText: 'Market' });
  await expect(market.locator('.amount')).toHaveText('-60 USD');
  await expect(market.locator('.other-money-value')).toHaveText('Full payment: 100 USD');

  await menu.click();
  await filter.click();
  await all.click();
  await distribution.uncheck();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(groceries).toContainText('-60 USD');
  await expect(groceries.getByRole('img')).toHaveCount(0);

  await menu.click();
  await filter.click();
  await all.click();
  await expect(dialog.getByRole('checkbox', { name: 'Unallocated', exact: true })).toBeChecked();
  await expect(distribution).toBeChecked();
  await apply.click();
  await expect(bar).toHaveAccessibleName(`Home 10%, ${travelName} 30%, Unallocated 60%`);

  await menu.click();
  await filter.click();
  await distribution.uncheck();
  await apply.click();
  await expect(groceries).toContainText('-200 USD');
  await expect(market.locator('.amount')).toHaveText('-100 USD');
  await expect(market.locator('.other-money-value')).toHaveCount(0);
  await expect(page.locator('li[data-id=income]')).toContainText('300 USD');
  await expect(bar).toHaveCount(0);
  await expect(wallets.getByRole('list')).toBeVisible();
  await expect(wallets.getByRole('listitem').filter({ hasText: 'Home' })).toContainText('Home -20 USD 10%');
  const travel = wallets.getByRole('listitem').filter({ hasText: travelName });
  await expect(travel).toContainText(`${travelName} -60 USD 30%`);
  const layout = await travel.evaluate((row) => {
    const name = row.querySelector('.name');
    const values = row.querySelector('.values');
    if (!name || !values) throw new Error('Missing wallet breakdown columns');
    return {
      gap: values.getBoundingClientRect().left - name.getBoundingClientRect().right,
      columnGap: Number.parseFloat(window.getComputedStyle(row).columnGap),
      clipped: name.scrollWidth > name.clientWidth,
    };
  });
  expect(layout.gap).toBeCloseTo(layout.columnGap, 0);
  expect(layout.clipped).toBe(false);
  await expect(travel.locator('.swatch')).toHaveCSS('background-color', 'rgb(184, 64, 130)');
  await expect(wallets.getByRole('listitem').filter({ hasText: 'Unallocated' })).toContainText(
    'Unallocated -120 USD 60%',
  );
  await menu.click();
  await page.getByRole('button', { name: 'Hide amounts', exact: true }).click();
  await expect(travel).toContainText('****** USD 30%');
  await menu.click();
  await page.getByRole('button', { name: 'Show amounts', exact: true }).click();
  await expect(travel).toContainText('-60 USD');
  await page.screenshot({ path: testInfo.outputPath('category-breakdowns-open-390px.png'), animations: 'disabled' });

  for (const section of [comments, wallets]) {
    const toggle = section.getByRole('button');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(section.getByRole('list')).toHaveCount(0);
    await expect(section.locator('.title')).toHaveCSS('font-weight', '700');
    await expect(section.getByText('Show', { exact: true })).toHaveCSS('font-weight', '400');
    const gapDifference = await section.evaluate((node) => {
      const bounds = node.getBoundingClientRect();
      const header = node.querySelector('h3')?.getBoundingClientRect();
      if (!header) return Infinity;
      const style = window.getComputedStyle(node);
      const top = header.top - bounds.top - Number.parseFloat(style.borderTopWidth);
      const bottom = bounds.bottom - header.bottom - Number.parseFloat(style.borderBottomWidth);
      return Math.abs(top - bottom);
    });
    expect(gapDifference).toBeLessThan(1);
  }
  await page.screenshot({
    path: testInfo.outputPath('category-breakdowns-collapsed-390px.png'),
    animations: 'disabled',
  });
  await wallets.getByRole('button').click();
  await expect(wallets.getByRole('list')).toBeVisible();
  await expect(comments.getByRole('list')).toHaveCount(0);
});

test('a 50/50 purchase shows the selected wallet share, its conversion and the original payment', async ({
  context,
  page,
}, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await importMockDataAsync(
    page,
    JSON.stringify({
      walletsEnabled: true,
      virtualWallets: [
        { id: 'travel', name: 'Поездки', color: '#298fd6' },
        { id: 'home', name: 'Дом', color: '#208060' },
      ],
      categories: [{ id: 'food', name: 'Продукты', type: 'OUT', icon: 'mdi:cart-outline' }],
      accounts: [{ id: 'card', name: 'Карта', currency: 'EUR' }],
      currencyRates: [{ id: 'usd-eur', cur1: 'USD', cur2: 'EUR', rate: 0.8 }],
      operations: [
        {
          id: 'market',
          accountId: 'card',
          categoryId: 'food',
          date: '2024-02-02T09:00:00Z',
          amount: 80,
          comment: 'Супермаркет',
          walletAllocation: {
            shares: [
              { walletId: 'travel', amount: 40 },
              { walletId: 'home', amount: 40 },
            ],
          },
        },
      ],
    }),
  );
  await page.goto('/analytics/categories', { waitUntil: 'networkidle' });
  const food = page.locator('li[data-id=food]');
  const row = page.getByTestId('TransactionListItem').filter({ hasText: 'Супермаркет' });
  const menu = page.getByRole('button', { name: 'Настройки аналитики' });
  const filter = page.getByRole('button', { name: 'Фильтр по кошелькам' });
  const apply = page.getByRole('button', { name: 'Применить' });
  await food.getByRole('button').click();
  await expect(row.locator('.amount')).toHaveText('-80 EUR');
  await menu.click();
  await filter.click();
  await page.getByRole('button', { name: 'Сбросить все' }).click();
  await page.getByRole('checkbox', { name: 'Поездки' }).check();
  await apply.click();
  await expect(food.locator('.amount')).toHaveText('-50 USD');
  await expect(row.locator('.amount')).toHaveText('-40 EUR');
  await expect(row.locator('.other-money-value')).toHaveText(['50 USD', 'Весь платёж: 80 EUR']);
  await page.screenshot({ path: testInfo.outputPath('category-wallet-half-390.png'), animations: 'disabled' });
  await row.click();
  await expect(page.locator('[name=amount]')).toHaveValue('80');
  await page.goBack();
  await menu.click();
  await filter.click();
  await page.getByRole('checkbox', { name: 'Дом' }).check();
  await apply.click();
  await expect(food.locator('.amount')).toHaveText('-100 USD');
  await expect(row.locator('.amount')).toHaveText('-80 EUR');
  await expect(row).not.toContainText('Весь платёж');
});

test('previews the icon and its color while creating a wallet', async ({ page }, testInfo) => {
  await page.goto('/wallets/create', { waitUntil: 'networkidle' });
  const form = page.getByTestId('WalletForm');
  const name = form.locator('[name=wallet-name]');
  const iconButton = form.getByTestId('WalletIconButton');
  const iconBackground = iconButton.locator('.circle');
  await name.fill('Camera');
  expect(await iconButton.evaluate((node) => node.getBoundingClientRect().right)).toBeLessThan(
    await name.evaluate((node) => node.getBoundingClientRect().left),
  );
  await iconButton.click();
  await page.getByTestId('WalletIconPicker').getByRole('button', { name: 'mdi:camera-outline', exact: true }).click();
  await expect(name).toHaveValue('Camera');
  await form.getByLabel('Color', { exact: true }).fill('#f5da50');
  await expect(iconBackground).toHaveCSS('background-color', 'rgb(245, 218, 80)');
  await expect(iconBackground.locator('svg')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await page.screenshot({ path: testInfo.outputPath('wallet-create-icon-390px.png'), animations: 'disabled' });
});
