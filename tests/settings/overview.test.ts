import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';

test.use({ locale: 'ru-RU' });
test.setTimeout(60_000);

const data = {
  walletsEnabled: true,
  participants: [
    { id: 'maria', name: 'Мария' },
    { id: 'alex', name: 'Александр Александрович Александров' },
  ],
  virtualWallets: [
    { id: 'daily', name: 'На каждый день', participantId: 'maria', color: '#b84082' },
    { id: 'reserve', name: 'Резерв на поездки', color: '#208060', icon: 'mdi:airplane' },
    { id: 'home', name: 'Дом и коммунальные услуги', icon: 'mdi:home', color: '#3284bf' },
    { id: 'old', name: 'Прошлый отпуск', archived: true },
    { id: 'past', name: 'Ремонт', archived: true },
    { id: 'savings', name: 'Накопления', archived: true },
  ],
  accounts: [{ id: 'card', name: 'Карта', currency: 'EUR' }],
  categories: [
    { id: 'food', name: 'Продукты', type: 'OUT' },
    { id: 'salary', name: 'Зарплата', type: 'IN' },
  ],
  operations: [
    {
      id: 'rent',
      accountId: 'card',
      categoryId: 'food',
      date: '2024-01-03T10:00:00Z',
      amount: 25,
      walletAllocation: { shares: [{ walletId: 'daily', amount: 25 }] },
    },
  ],
};

test('settings show the selected participant, with one or two columns of wallets', async ({ page }, testInfo) => {
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings', { waitUntil: 'networkidle' });
  const link = (href: string) => page.locator(`.list-group a[href="${href}"]`);
  const participants = link('/settings/participants');
  await expect(participants).toHaveAccessibleName('Участники');
  await expect(link('/settings/wallets')).toHaveAccessibleName('Кошельки');
  await expect(participants.locator('.setting-icon svg path').first()).toHaveAttribute('fill', 'none');
  const select = async (id: string) => {
    await participants.click();
    const picker = page.getByTestId('ParticipantPicker');
    await expect(page.getByTestId('ParticipantsPage').locator('ul')).toHaveCSS('row-gap', '10px');
    await picker.selectOption(id);
    await expect(picker).toBeEnabled();
    await page.getByRole('button', { name: 'Назад', exact: true }).click();
  };
  await select('alex');
  await expect(participants).toContainText(data.participants[1].name);
  expect(await participants.evaluate((link) => link.scrollWidth <= link.clientWidth)).toBe(true);
  await select('');
  await expect(participants).toHaveAccessibleName('Участники');
  await select('maria');
  await expect(participants).toHaveAccessibleName('Участники Мария');
  await page.screenshot({ path: testInfo.outputPath('settings-390.png'), animations: 'disabled' });
  await link('/settings/wallets').click();
  const active = page.getByTestId('ActiveWallets');
  const archived = page.getByTestId('ArchivedWallets');
  await archived.locator('summary').click();
  for (const [width, columns] of [
    [390, 1],
    [1280, 2],
  ]) {
    await page.setViewportSize({ width, height: 844 });
    for (const grid of [active, archived]) {
      const cards = grid.getByTestId('WalletCard');
      await expect(cards).toHaveCount(3);
      await expect(cards.first().locator('..')).toHaveCSS('gap', '10px');
      await expect
        .poll(() => cards.evaluateAll((items) => new Set(items.map((item) => item.getBoundingClientRect().left)).size))
        .toBe(columns);
    }
    await page.screenshot({ path: testInfo.outputPath(`wallet-settings-${width}.png`), animations: 'disabled' });
  }
});
