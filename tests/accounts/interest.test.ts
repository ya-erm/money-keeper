import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync } from '@tests/helpers';

test.use({ locale: 'ru-RU', viewport: { width: 390, height: 844 } });
test.setTimeout(80000);

test('interest estimates on account cards use the visible balance and never expose hidden amounts', async ({
  page,
}, info) => {
  const deposit = { type: 'deposit', annualRate: 12, autoRenew: true };
  const accounts = [
    {
      id: 'term',
      name: 'На полгода',
      currency: 'RUB',
      color: '#b9defa',
      icon: 'mdi:bank-outline',
      product: { ...deposit, openedOn: '2024-01-01', maturesOn: '2024-07-01', termMonths: 6 },
    },
    {
      id: 'reserve',
      name: 'Резерв',
      currency: 'EUR',
      color: '#b7ebdb',
      icon: 'mdi:safe-square-outline',
      product: { type: 'savings', annualRate: 7.5 },
    },
    { id: 'incomplete', name: 'Без срока', currency: 'USD', product: deposit },
    { id: 'no-rate', name: 'Без ставки', currency: 'USD', product: { type: 'savings' } },
  ];
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts,
      categories: [{ id: 'in', type: 'IN', name: 'Пополнение' }],
      operations: [
        { id: 'start', accountId: 'term', amount: 100000, categoryId: 'in', date: '2024-01-01T10:00:00Z' },
        { id: 'extra', accountId: 'term', amount: 20000, categoryId: 'in', date: '2024-01-14T10:00:00Z' },
        { id: 'future', accountId: 'term', amount: 5000, categoryId: 'in', date: '2024-05-01T10:00:00Z' },
        { id: 'reserve-in', accountId: 'reserve', amount: 12000, categoryId: 'in', date: '2024-01-02T10:00:00Z' },
      ],
    }),
  );
  const card = (name: string) => page.getByTestId('AccountCard').filter({ hasText: name });
  const button = (name: string) => card(name).getByRole('button', { name: /Расчёт дохода/ });
  const dialog = page.getByRole('dialog', { name: 'Расчёт дохода' });
  const capture = async (name: string) => {
    await page.mouse.move(0, 0);
    await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled' });
  };
  await openPathAsync(page, '/accounts?account-card=term');
  await expect(button('Без ставки')).toHaveCount(0);
  await expect(button('На полгода').locator('svg')).toBeVisible();
  await capture('deposit-card-390');
  await button('На полгода').click();
  await expect(dialog.locator('strong')).toHaveText('127 200 RUB');
  await expect(dialog.locator('.result > span').first()).toHaveText('Через 6 месяцев');
  await expect(dialog.locator('dt')).toHaveText(['За месяц', 'За год']);
  await expect(dialog.locator('dd')).toHaveText(['1 200 RUB', '14 400 RUB']);
  await expect(dialog).toContainText('01.01.2024 – 01.07.2024');
  await capture('deposit-390');
  await dialog.getByRole('button', { name: 'Закрыть' }).click();
  await expect(dialog).toHaveCount(0);
  const balance = card('На полгода').getByTestId('AccountBalanceToggle');
  await balance.click();
  await expect(button('На полгода')).toHaveCount(0);
  await expect(card('На полгода')).toContainText('12% годовых');
  await expect(card('На полгода')).not.toContainText('127 200');
  await balance.click();
  await expect(button('На полгода')).toBeVisible();
  await openPathAsync(page, '/accounts?account-card=reserve');
  await expect(button('Резерв')).toBeInViewport();
  await button('Резерв').click();
  await expect(dialog.locator('strong')).toHaveText('75 EUR');
  await expect(dialog).toContainText('За месяц');
  await expect(dialog.locator('dt')).toHaveText('За год');
  await expect(dialog.locator('dd')).toHaveText('900 EUR');
  await capture('savings-390');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 680 });
  await expect(page.locator('body')).toHaveClass(/dark-mode/);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await capture('savings-dark-320');
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await openPathAsync(page, '/accounts?account-card=incomplete');
  await button('Без срока').click();
  await expect(dialog).toContainText('укажите срок');
  await expect(dialog.locator('strong')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

for (const [end, label] of [
  ['2024-01-22', 'Через 21 день'],
  ['2024-04-01', 'Через 3 месяца'],
  ['2024-02-03', 'Через 1 месяц 2 дня'],
]) {
  test('deposit term ' + label, async ({ page }, info) => {
    await importMockDataAsync(
      page,
      JSON.stringify({
        accounts: [
          {
            id: 'term',
            name: 'Вклад',
            currency: 'RUB',
            product: { type: 'deposit', annualRate: 12, openedOn: '2024-01-01', maturesOn: end },
          },
        ],
        categories: [{ id: 'in', type: 'IN', name: 'Пополнение' }],
        operations: [
          { id: 'start', accountId: 'term', amount: 120000, categoryId: 'in', date: '2024-01-01T10:00:00Z' },
        ],
      }),
    );
    await openPathAsync(page, '/accounts?account-card=term');
    await page.getByRole('button', { name: /Расчёт дохода/ }).click();
    await expect(page.getByRole('dialog').locator('.result > span').first()).toHaveText(label);
    await expect(page.getByRole('dialog').locator('dt')).toHaveText(['За месяц', 'За год']);
    await expect(page.getByRole('dialog')).not.toContainText(/365 дней|Срок —/);
    await page.mouse.move(0, 0);
    await page.screenshot({ path: info.outputPath(end + '.png'), animations: 'disabled' });
  });
}
