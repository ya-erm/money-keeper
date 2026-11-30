import type { Page } from '@playwright/test';
import { test, expect } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';

test.use({ locale: 'ru-RU', actionTimeout: 10000 });
test.setTimeout(90000);
test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime('2026-11-30T12:00:00Z');
});
const backup = {
  walletsEnabled: true,
  participants: [{ id: 'alex', name: 'Алексей', currency: 'EUR', walletsOrder: ['alice', 'bob'] }],
  virtualWallets: [
    { id: 'alice', name: 'Алексей', participantId: 'alex' },
    { id: 'bob', name: 'Мария' },
  ],
  accounts: [
    { id: 'a', name: 'Карта EUR', currency: 'EUR' },
    { id: 'b', name: 'Наличные EUR', currency: 'EUR' },
    { id: 'rsd', name: 'Карта RSD', currency: 'RSD' },
  ],
  categories: [
    { id: 'in', name: 'Доход', type: 'IN' },
    { id: 'out', name: 'Покупки', type: 'OUT' },
  ],
  operations: [
    {
      id: 'salary',
      accountId: 'a',
      categoryId: 'in',
      date: '2026-11-01T12:00:00Z',
      amount: 1000,
      walletAllocation: { shares: [{ walletId: 'alice', amount: 400 }] },
    },
    { id: 'cash', accountId: 'b', categoryId: 'in', date: '2026-11-01T12:00:00Z', amount: 300 },
    { id: 'rsd-income', accountId: 'rsd', categoryId: 'in', date: '2026-11-01T12:00:00Z', amount: 120000 },
  ],
  walletTransfers: [{ id: 'legacy', toWalletId: 'alice', currency: 'EUR', amount: 100, date: '2026-11-20T12:00:00Z' }],
  accountTags: [],
  operationTags: [],
  currencyRates: [],
  groupings: [],
  repeatings: [],
};
async function seed(page: Page, variant: 'normal' | 'empty' | 'archived' | 'deleted' = 'normal') {
  const data = JSON.parse(JSON.stringify(backup));
  if (variant === 'empty') data.virtualWallets = [];
  if (variant === 'archived') data.accounts[1].archived = true;
  if (variant === 'deleted') {
    data.accounts[1].deleted = true;
    data.walletTransfers[0].unallocatedAccountId = 'b';
  }
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await page.getByTestId('ParticipantPicker').selectOption('alex');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.goto('/wallets', { waitUntil: 'networkidle' });
}

async function openOverview(page: Page) {
  await page
    .getByTestId('UnallocatedCard')
    .getByRole('link', { name: /Нераспределённое/ })
    .click();
  await expect(page).toHaveURL(/unallocated=1/);
  await expect(page.getByTestId('UnallocatedDetails')).toBeVisible();
}
async function expand(page: Page, currency = 'EUR') {
  const item = page.locator(`[data-testid="UnallocatedCurrency"][data-currency="${currency}"]`);
  if (!(await item.evaluate((el) => (el as HTMLDetailsElement).open))) await item.locator('summary').click();
  return item;
}
async function pickAccount(page: Page, name: string) {
  await page.getByTestId('UnallocatedAccountSelect').getByRole('button').click();
  await page.getByTestId('UnallocatedAccountSelect.Portal').getByRole('button', { name, exact: true }).click();
}
async function pickWallet(page: Page, source: boolean, name: string) {
  const id = source ? 'SourceWalletSelect' : 'DestinationWalletSelect';
  await page.getByTestId(id).getByRole('button').click();
  await page.getByTestId(`${id}.Portal`).getByRole('button', { name, exact: true }).click();
}
async function save(page: Page) {
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletTransferForm')).toHaveCount(0);
}
async function exported(page: Page) {
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  return JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
}

test('unallocated funds have their own pseudo-card with expandable currencies and reconciled account rows', async ({
  page,
}) => {
  await seed(page);
  await expect(page.getByTestId('UnallocatedDetails')).toHaveCount(0);
  await expect(page.locator('details.unallocated')).toHaveCount(0);
  await expect(page.getByTestId('WalletCard')).toHaveCount(2);
  await openOverview(page);
  await expect(page.getByTestId('WalletDetails')).toHaveCount(0);
  const eur = await expand(page);
  await expect(eur.locator('summary')).toContainText('800');
  await expect(eur.locator('[data-account-id=a]')).toContainText('600');
  await expect(eur.locator('[data-account-id=b]')).toContainText('300');
  await expect(eur.getByTestId('UnallocatedUnattributed')).toContainText('-100');
  await page.screenshot({
    path: 'output/unallocated/01-account-breakdown-390.png',
    fullPage: true,
    animations: 'disabled',
  });
  const rsd = await expand(page, 'RSD');
  await expect(rsd.locator('[data-account-id=rsd]')).toContainText('120\u00a0000');
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('UnallocatedCard')).toHaveCount(1);
  await expect(page.locator('section.unallocated')).toHaveCount(0);
  await expect(
    page.getByTestId('UnallocatedCard').getByRole('button', { name: 'Редактировать кошелёк', exact: true }),
  ).toHaveCount(0);
  const data = await exported(page);
  expect(data.virtualWallets).toHaveLength(2);
  expect(data.participants[0].walletsOrder).toEqual(['alice', 'bob']);
});

test('new distributions require an explicit bank account when there is a choice and persist only virtual bookkeeping', async ({
  page,
}) => {
  await seed(page);
  await openOverview(page);
  await page.getByTestId('UnallocatedCard').getByRole('link', { name: 'Перевести', exact: true }).click();
  await pickWallet(page, false, 'Алексей');
  await page.locator('[name=wallet-amount]').fill('200');
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletTransferForm')).toBeVisible();
  await expect(page.getByText('Выберите реальный счёт для распределения.', { exact: true })).toBeVisible();
  await pickAccount(page, 'Наличные EUR');
  await page.screenshot({
    path: 'output/unallocated/02-bank-attribution-390.png',
    fullPage: true,
    animations: 'disabled',
  });
  await save(page);
  await expect(page).toHaveURL(/unallocated=1/);
  await page.reload({ waitUntil: 'networkidle' });
  const eur = await expand(page);
  await expect(eur.locator('summary')).toContainText('600');
  await expect(eur.locator('[data-account-id=b]')).toContainText('100');
  await page.goto('/wallets/transfer?wallet=alice', { waitUntil: 'networkidle' });
  await pickWallet(page, false, 'Нераспределённое');
  await page.locator('[name=wallet-amount]').fill('75');
  await pickAccount(page, 'Карта EUR');
  await save(page);
  const data = await exported(page);
  expect(data.operations).toHaveLength(3);
  expect(data.walletTransfers).toHaveLength(3);
  expect(data.walletTransfers.find((item: { amount: number }) => item.amount === 200)).toMatchObject({
    unallocatedAccountId: 'b',
    toWalletId: 'alice',
    currency: 'EUR',
  });
  expect(data.walletTransfers.find((item: { amount: number }) => item.amount === 75)).toMatchObject({
    unallocatedAccountId: 'a',
    fromWalletId: 'alice',
    currency: 'EUR',
  });
});

test('legacy transfers stay unassigned until selected, can be clarified, and can clear attribution again', async ({
  page,
}) => {
  await seed(page, 'archived');
  await page.goto('/wallets/transfer?transfer=legacy&wallet=alice', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Выберите счёт');
  await pickAccount(page, 'Карта EUR');
  await save(page);
  await page.goto('/wallets?unallocated=1', { waitUntil: 'networkidle' });
  const eur = await expand(page);
  await expect(eur.getByTestId('UnallocatedUnattributed')).toHaveCount(0);
  await expect(eur.locator('[data-account-id=a]')).toContainText('500');
  await page.goto('/wallets/transfer?transfer=legacy&wallet=alice', { waitUntil: 'networkidle' });
  await page
    .getByTestId('UnallocatedAccountField')
    .getByRole('button', { name: 'Без привязки к счёту', exact: true })
    .click();
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers).toHaveLength(1);
  expect(data.walletTransfers[0].unallocatedAccountId).toBeUndefined();
  expect(data.walletTransfers[0].date).toBe(backup.walletTransfers[0].date);
});

test('a currency with one account selects it automatically and changing currency invalidates an incompatible selection', async ({
  page,
}) => {
  await seed(page);
  await openOverview(page);
  const rsd = await expand(page, 'RSD');
  await rsd.getByRole('link', { name: 'Перевести', exact: true }).click();
  await expect(page.getByTestId('WalletCurrencyButton')).toHaveText('RSD');
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Карта RSD');
  await page.getByTestId('WalletCurrencyButton').click();
  await page.getByTestId('RecentWalletCurrencies').getByRole('button', { name: 'EUR', exact: true }).click();
  await page.getByTestId('WalletCurrencyForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Выберите счёт');
  await pickAccount(page, 'Карта EUR');
  await pickWallet(page, false, 'Алексей');
  await page.locator('[name=wallet-amount]').fill('10');
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers.find((item: { amount: number }) => item.amount === 10)).toMatchObject({
    currency: 'EUR',
    unallocatedAccountId: 'a',
  });
});

test('the pseudo-card works before the first wallet exists and is never stored as a wallet', async ({ page }) => {
  await seed(page, 'empty');
  await expect(page.getByTestId('WalletCard')).toHaveCount(0);
  await expect(page.getByTestId('UnallocatedDetails')).toBeVisible();
  await page.getByTestId('UnallocatedCard').getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  await page.locator('[name=wallet-name]').fill('Бюджет');
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletForm')).toHaveCount(0);
  const data = await exported(page);
  expect(data.virtualWallets).toHaveLength(1);
  expect(data.virtualWallets[0].name).toBe('Бюджет');
  expect(data.virtualWallets[0].id).not.toBe('');
});

test('local and global balance privacy also mask all expanded account amounts', async ({ page }) => {
  await seed(page);
  await openOverview(page);
  const eur = await expand(page);
  await page.getByTestId('UnallocatedCard').getByRole('button', { name: 'Скрыть сумму', exact: true }).click();
  await expect(eur.getByTestId('UnallocatedAccount').first()).toContainText('******');
  await expect(eur.locator('.negative')).toHaveCount(0);
  await page.screenshot({ path: 'output/unallocated/03-private-390.png', fullPage: true, animations: 'disabled' });
  await page.getByTestId('UnallocatedCard').getByRole('button', { name: 'Показать сумму', exact: true }).click();
  await expect(eur.locator('[data-account-id=a]')).toContainText('600');
  await page.getByTestId('MenuItem').filter({ hasText: 'Настройки' }).click();
  await page.getByRole('button', { name: 'Скрывать суммы', exact: true }).click();
  await page.getByTestId('MenuItem').filter({ hasText: 'Кошельки' }).click();
  await openOverview(page);
  await expand(page);
  await expect(page.getByTestId('UnallocatedAccount').first()).toContainText('******');
});

test('keeps a historical deleted account on an existing transfer when only its comment changes', async ({ page }) => {
  await seed(page, 'deleted');
  await page.goto('/wallets/transfer?transfer=legacy&wallet=alice', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Наличные EUR');
  await page.locator('[name=wallet-comment]').fill('Исторический счёт');
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers[0]).toMatchObject({
    id: 'legacy',
    unallocatedAccountId: 'b',
    comment: 'Исторический счёт',
  });
  expect(data.operations).toHaveLength(3);
});
