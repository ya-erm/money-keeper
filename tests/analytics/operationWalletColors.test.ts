import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';

test('shows wallet-colored outlines in operation lists and stacks wallet settings on mobile', async ({
  page,
}, testInfo) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      walletsEnabled: false,
      virtualWallets: [
        { id: 'travel', name: 'Travel', color: '#b84082' },
        { id: 'home', name: 'Home', color: '#208060' },
      ],
      accounts: [{ id: 'card', name: 'Card', currency: 'USD' }],
      categories: [{ id: 'food', name: 'Groceries', type: 'OUT', icon: 'mdi:cart-outline' }],
      operations: [
        {
          id: 'market',
          date: '2024-02-02T09:00:00Z',
          accountId: 'card',
          categoryId: 'food',
          amount: 100,
          comment: 'Market',
          walletAllocation: {
            shares: [
              { walletId: 'travel', amount: 50 },
              { walletId: 'home', amount: 50 },
            ],
          },
        },
        {
          id: 'weekly',
          date: '2024-02-01T09:00:00Z',
          accountId: 'card',
          categoryId: 'food',
          amount: 30,
          comment: 'Weekly shop',
        },
      ],
    }),
  );
  const wallets = page.getByTestId('EnableWallets');
  const toggle = page.getByRole('checkbox', { name: 'Outline operation icons with wallet colors' });
  const market = page.getByTestId('TransactionListItem').and(page.locator('[data-id=market]'));
  const ring = market.getByTestId('OperationWalletRing');
  await page.goto('/accounts', { waitUntil: 'networkidle' });
  await expect(market).toBeVisible();
  await expect(ring).toHaveCount(0);

  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  const cards = page.getByTestId('ActiveWallets').getByTestId('WalletCard');
  await expect(cards).toHaveCount(2);
  const [first, second] = await cards.evaluateAll((items) => items.map((item) => item.getBoundingClientRect()));
  expect(first.left).toBe(second.left);
  expect(first.bottom).toBeLessThan(second.top);
  await expect(toggle).toHaveCount(0);
  await wallets.check();
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath('wallet-settings-column-390px.png'), animations: 'disabled' });

  await page.goto('/accounts', { waitUntil: 'networkidle' });
  await expect(ring).toHaveAccessibleName('Travel 50%, Home 50%');
  await expect(ring).toHaveCSS(
    'background-image',
    /^conic-gradient\(rgb\(184, 64, 130\).+50%.+rgb\(32, 128, 96\).+100%\)$/,
  );
  await expect(page.getByTestId('OperationWalletRing')).toHaveCount(1);
  await page.screenshot({
    path: testInfo.outputPath('account-operation-wallet-ring-390px.png'),
    animations: 'disabled',
  });

  await page.goto('/wallets?wallet=travel', { waitUntil: 'networkidle' });
  await expect(ring).toHaveAccessibleName('Travel 50%, Home 50%');
  await page.screenshot({ path: testInfo.outputPath('wallet-operation-ring-390px.png'), animations: 'disabled' });

  await page.goto('/analytics/categories', { waitUntil: 'networkidle' });
  await page.locator('li[data-id=food]').getByRole('button').click();
  await expect(ring).toHaveAccessibleName('Travel 50%, Home 50%');
  await page.screenshot({
    path: testInfo.outputPath('analytics-operation-wallet-ring-390px.png'),
    animations: 'disabled',
  });

  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(toggle).toBeEnabled();
  await wallets.uncheck();
  await expect(toggle).toHaveCount(0);
  await wallets.check();
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(wallets).toBeChecked();
  await expect(toggle).toBeVisible();
  await expect(toggle).not.toBeChecked();
  await page.goto('/accounts', { waitUntil: 'networkidle' });
  await expect(market).toBeVisible();
  await expect(ring).toHaveCount(0);
});
