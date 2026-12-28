import { expect, test } from '@tests/fixtures';
import { openPathAsync, seedGuest } from '@tests/helpers';

test.use({ locale: 'ru-RU', viewport: { width: 390, height: 844 } });

test('overview charts include the first month of activity and keep it after rollover', async ({ page }, info) => {
  await seedGuest(
    page,
    JSON.stringify({
      accounts: [{ id: 'card', name: 'Карта', currency: 'USD', color: '#328bd8' }],
      categories: [
        { id: 'salary', name: 'Зарплата', type: 'IN' },
        { id: 'food', name: 'Продукты', type: 'OUT' },
      ],
      operations: [
        { id: 'in', accountId: 'card', categoryId: 'salary', amount: 850, date: '2024-02-01T00:00:00+03:00' },
        { id: 'out', accountId: 'card', categoryId: 'food', amount: 220, date: '2024-02-02T10:00:00+03:00' },
      ],
    }),
  );
  await openPathAsync(page, '/analytics');
  const balance = page.getByRole('link', { name: 'Общий баланс' });
  const flow = page.getByRole('link', { name: 'Доходы / Расходы' });
  for (const card of [balance, flow]) {
    const labels = card.locator('.month-labels span');
    await expect(labels).toHaveCount(12);
    await expect(labels.last()).toHaveText('фев');
  }
  await expect(balance.locator('.balance-summary span').last()).toHaveText('630 USD');
  await expect(flow.locator('dd')).toHaveText(['850 USD', '-220 USD']);
  await flow.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('current-month-390.png'), animations: 'disabled' });

  await page.clock.setSystemTime('2024-03-01T00:00:00+03:00');
  await page.reload();
  await expect(flow.locator('.month-labels span').last()).toHaveText('мар');
  await expect(flow.locator('dd')).toHaveText(['0 USD', '0 USD']);
  await expect(balance.locator('.balance-summary span').last()).toHaveText('630 USD');
});
