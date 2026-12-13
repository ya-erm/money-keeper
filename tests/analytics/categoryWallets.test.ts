import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';

test('filters category totals and shows wallet shares only when requested', async ({ page }, testInfo) => {
  const filter = page.getByRole('button', { name: 'Filter by wallets' });
  await page.goto('/analytics/categories', { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Hide amounts' })).toBeVisible();
  await expect(filter).toHaveCount(0);

  await importMockDataAsync(
    page,
    JSON.stringify({
      walletsEnabled: true,
      virtualWallets: [
        { id: 'travel', name: 'Travel' },
        { id: 'home', name: 'Home' },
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
  await page.goto('/analytics/categories', { waitUntil: 'networkidle' });
  const groceries = page.locator('li[data-id=food]');
  const bar = groceries.getByRole('img', { name: /Travel/ });
  const dialog = page.getByRole('dialog', { name: 'Filter by wallets' });
  const apply = dialog.getByRole('button', { name: 'Apply' });
  const all = dialog.getByRole('button', { name: 'Select all' });
  const clear = dialog.getByRole('button', { name: 'Clear selection' });
  const distribution = dialog.getByRole('checkbox', { name: 'Show wallet distribution' });

  await expect(groceries).toContainText('-200 USD');
  await expect(bar).toHaveCount(0);
  await filter.click();
  await expect(all).toBeDisabled();
  await distribution.check();
  await page.screenshot({ path: testInfo.outputPath('category-wallet-filter-390px.png'), animations: 'disabled' });
  await apply.click();
  await expect(bar).toHaveAccessibleName('Home 10%, Travel 30%, Unallocated 60%');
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

  await filter.click();
  await clear.click();
  await expect(dialog.getByRole('checkbox', { name: 'Travel', exact: true })).not.toBeChecked();
  await apply.click();
  await expect(page.getByText('No wallets selected')).toBeVisible();
  await expect(groceries).toHaveCount(0);

  await filter.click();
  await dialog.getByRole('checkbox', { name: 'Travel', exact: true }).check();
  await apply.click();
  await expect(groceries).toContainText('-60 USD');
  await expect(page.locator('li[data-id=transport]')).toContainText('-50 USD');
  await expect(page.locator('li[data-id=income]')).toHaveCount(0);
  await expect(bar).toHaveAccessibleName('Travel 100%');
  await groceries.getByRole('button').click();
  const comments = page.getByRole('region', { name: 'By comment' });
  await expect(comments.getByRole('listitem')).toHaveCount(1);
  await expect(comments.getByRole('listitem')).toContainText('Market -60 USD');

  await filter.click();
  await all.click();
  await distribution.uncheck();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(groceries).toContainText('-60 USD');
  await expect(bar).toHaveAccessibleName('Travel 100%');

  await filter.click();
  await all.click();
  await expect(dialog.getByRole('checkbox', { name: 'Unallocated', exact: true })).toBeChecked();
  await distribution.uncheck();
  await apply.click();
  await expect(groceries).toContainText('-200 USD');
  await expect(page.locator('li[data-id=income]')).toContainText('300 USD');
  await expect(bar).toHaveCount(0);
});
