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
  currencyRates: [{ id: 'eur-usd', cur1: 'EUR', cur2: 'USD', rate: 1.1 }],
  knownPlaces: ['Дом', 'Работа', 'Магазин'].map((name, i) => ({
    id: String(i),
    name,
    latitude: 45 + i,
    longitude: 20,
  })),
  repeatings: [{ id: 'rent', interval: 'month', count: 1 }],
  operations: [
    {
      id: 'rent',
      accountId: 'card',
      categoryId: 'food',
      date: '2024-01-03T10:00:00Z',
      repeatingId: 'rent',
      amount: 25,
      walletAllocation: { shares: [{ walletId: 'daily', amount: 25 }] },
    },
  ],
};

test('settings show section counts and the selected participant, with one or two columns of wallets', async ({
  page,
}, testInfo) => {
  let tokenRequests = 0;
  await page.route('**/api/v2/auth/tokens', async (route) => {
    tokenRequests++;
    await route.abort();
  });
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings', { waitUntil: 'networkidle' });
  const link = (href: string) => page.locator(`.list-group a[href="${href}"]`);
  const participants = link('/settings/participants');
  await expect(participants).toHaveAccessibleName('Участники');
  await expect(link('/categories')).toHaveAccessibleName('Категории 2 шт.');
  await expect(link('/settings/currency-rates')).toHaveAccessibleName('Курсы валют 1 шт.');
  await expect(link('/settings/known-places')).toHaveAccessibleName('Известные места 3 шт.');
  await expect(link('/repeatings')).toHaveAccessibleName('Повторяющиеся операции 1 шт.');
  await expect(link('/settings/wallets')).toHaveAccessibleName('Кошельки 6 шт.');
  await expect(link('/settings/api-tokens')).toHaveCount(0);
  const select = async (id: string) => {
    await participants.click();
    const picker = page.getByTestId('ParticipantPicker');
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
  expect(tokenRequests).toBe(0);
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
      await expect
        .poll(() => cards.evaluateAll((items) => new Set(items.map((item) => item.getBoundingClientRect().left)).size))
        .toBe(columns);
    }
    await page.screenshot({ path: testInfo.outputPath(`wallet-settings-${width}.png`), animations: 'disabled' });
  }
});

test('active API token count is available to signed-in members and stays blank when unavailable', async ({
  page,
}, testInfo) => {
  await page.goto('/settings', { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const owner = 'settings-test';
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('mk-2');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(['members', 'globalSettings', 'memberSettings'], 'readwrite');
    tx.objectStore('members').put({ uuid: owner, login: 'demo', publicKey: '', privateKey: '' });
    tx.objectStore('globalSettings').put({
      id: 'global',
      selectedMember: owner,
      selectedParticipants: { [owner]: 'maria' },
    });
    tx.objectStore('memberSettings').put({ owner, syncNumber: 0, encryption: 'none', currency: 'EUR' });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.route('**/api/v2/journal/get-updates', (route) => {
    const journal =
      route.request().postDataJSON().start === 0
        ? [{ order: 1, encryption: 'none', data: JSON.stringify({ snapshot: data }) }]
        : [];
    return route.fulfill({ json: { journal } });
  });
  let count: number | null = 2;
  await page.route('**/api/v2/auth/tokens', (route) =>
    count === null
      ? route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } })
      : route.fulfill({ json: { tokens: Array.from({ length: count }, (_, i) => ({ current: i === 0 })) } }),
  );
  const tokens = page.locator('a[href="/settings/api-tokens"]');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(tokens).toHaveAccessibleName('API токены 2 шт.');
  await expect(page.locator('a[href="/settings/participants"]')).toHaveAccessibleName('Участники Мария');
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.screenshot({ path: testInfo.outputPath('settings-member-390.png'), animations: 'disabled' });
  count = 0;
  await page.reload({ waitUntil: 'networkidle' });
  await expect(tokens).toHaveAccessibleName('API токены 0 шт.');
  count = null;
  await page.reload({ waitUntil: 'networkidle' });
  await expect(tokens).toHaveAccessibleName('API токены');
  await expect(page.locator('a[href="/settings/wallets"]')).toHaveAccessibleName('Кошельки 6 шт.');
});
