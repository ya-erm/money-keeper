import type { Page } from '@playwright/test';
import { test, expect } from '@tests/fixtures';
import { importMockDataAsync, selectCurrency } from '@tests/helpers';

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
async function pickAccount(page: Page, name: string, field = 'UnallocatedAccountSelect') {
  await page.getByTestId(field).getByRole('button').click();
  await page
    .getByTestId(field + '.Portal')
    .getByRole('button', { name, exact: true })
    .click();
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

test('new distributions require a bank account and persist only virtual bookkeeping', async ({ page }) => {
  await seed(page);
  await openOverview(page);
  await page.getByTestId('UnallocatedCard').getByRole('link', { name: 'Перераспределить', exact: true }).click();
  await pickWallet(page, false, 'Алексей');
  await page.locator('[name=wallet-amount]').fill('200');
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

test('legacy transfers require an account on edit and cannot clear it again', async ({ page }) => {
  await seed(page, 'archived');
  await page.goto('/wallets/transfer?transfer=legacy&wallet=alice', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Выберите счёт');
  await page.getByRole('button', { name: 'Готово', exact: true }).click();
  await expect(page.getByText('Выберите счёт в EUR.', { exact: true })).toBeVisible();
  await pickAccount(page, 'Карта EUR');
  await save(page);
  await page.goto('/wallets?unallocated=1', { waitUntil: 'networkidle' });
  const eur = await expand(page);
  await expect(eur.getByTestId('UnallocatedUnattributed')).toHaveCount(0);
  await expect(eur.locator('[data-account-id=a]')).toContainText('500');
  await page.goto('/wallets/transfer?transfer=legacy&wallet=alice', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('UnallocatedAccountField')).not.toContainText('Без привязки к счёту');
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Карта EUR');
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers).toHaveLength(1);
  expect(data.walletTransfers[0].unallocatedAccountId).toBe('a');
  expect(data.walletTransfers[0].date).toBe(backup.walletTransfers[0].date);
});

test('a currency with one account selects it automatically and changing currency invalidates an incompatible selection', async ({
  page,
}) => {
  await seed(page);
  await openOverview(page);
  const rsd = await expand(page, 'RSD');
  await rsd.getByRole('link', { name: 'Перераспределить', exact: true }).click();
  await expect(page.getByTestId('WalletCurrencyButton')).toHaveText('RSD');
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Карта RSD');
  await page.getByTestId('WalletCurrencyButton').click();
  await selectCurrency(page, 'EUR');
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

test('cannot save a distribution without a matching account or clear the only suggested account', async ({ page }) => {
  await seed(page);
  await page.goto('/wallets/transfer?wallet=alice&currency=EUR', { waitUntil: 'networkidle' });
  await pickWallet(page, false, 'Нераспределённое');
  await page.locator('[name=wallet-amount]').fill('25');
  const field = page.getByTestId('UnallocatedAccountField');
  await expect(field).not.toContainText('опционально');
  await expect(field).toContainText('Выберите счёт');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByText('Выберите счёт в EUR.', { exact: true })).toBeVisible();
  await page.getByTestId('WalletCurrencyButton').click();
  await selectCurrency(page, 'USD');
  await expect(field).toContainText('Нет активного счёта в USD');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Нет активного счёта в USD' })).toBeVisible();
  await page.getByTestId('WalletCurrencyButton').click();
  await selectCurrency(page, 'RSD');
  await expect(field).toContainText('Карта RSD');
  await expect(field).not.toContainText('Без привязки к счёту');
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers).toHaveLength(2);
  expect(data.walletTransfers.find((item: { amount: number }) => item.amount === 25)).toMatchObject({
    currency: 'RSD',
    unallocatedAccountId: 'rsd',
  });
  expect(data.operations).toHaveLength(3);
});

test('one conversion covers the exact deficit, survives reload and can be edited or deleted without bank payments', async ({
  page,
}) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      ...backup,
      operations: [
        ...backup.operations,
        {
          id: 'spending',
          accountId: 'rsd',
          categoryId: 'out',
          date: '2026-11-29T13:00:00Z',
          amount: 1234,
          walletAllocation: { shares: [{ walletId: 'alice', amount: 1234 }] },
        },
      ],
      currencyRates: [{ id: 'eur-rsd', cur1: 'EUR', cur2: 'RSD', rate: 120 }],
    }),
  );
  await page.goto('/wallets?wallet=alice', { waitUntil: 'networkidle' });
  const wallet = page.getByTestId('WalletCard').filter({ hasText: 'Алексей' });
  await expect(wallet).toContainText('-1 234 RSD');
  await expect(wallet.getByRole('link', { name: 'Конвертировать' })).toHaveCount(0);
  await wallet.getByRole('link', { name: 'Перераспределить', exact: true }).click();
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Алексей');
  await page.getByTestId('WalletTransferType.Button.conversion').click();
  const debit = page.getByRole('spinbutton', { name: 'Откуда', exact: true });
  const credit = page.getByRole('spinbutton', { name: 'Куда', exact: true });
  await expect(debit).toHaveValue('10.28');
  await expect(credit).toHaveValue('1234');
  await expect(page.getByTestId('UnallocatedAccountField')).toHaveCount(0);
  await expect(page.getByTestId('ConversionTargetAccountSelect')).toContainText('Карта RSD');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByText('Выберите счёт в EUR.', { exact: true })).toBeVisible();
  await pickAccount(page, 'Карта EUR', 'ConversionSourceAccountSelect');
  await debit.fill('10');
  await expect(credit).toHaveValue('1200');
  await credit.fill('1234');
  await expect(debit).toHaveValue('10.28');
  await credit.blur();
  await expect(page.getByTestId('WalletTransferForm')).toContainText('+10.28 EUR и -1 234 RSD');
  await expect(page.getByTestId('CurrencyFlag')).toHaveCount(2);
  await expect(page.getByText('Выберите счёт в EUR.', { exact: true })).toBeHidden();
  await page.getByTestId('WalletTransferType.Button.conversion').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'output/conversion/convert-390.png', fullPage: true, animations: 'disabled' });
  await save(page);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(wallet.getByTestId('WalletBalance')).toHaveText('489.72 EUR');
  const row = page.getByTestId('WalletHistoryEntry').filter({ hasText: 'Виртуальная конвертация' });
  await expect(row).toHaveCount(1);
  await expect(row.getByText('EUR → RSD', { exact: true })).toBeVisible();
  await expect(page.getByTestId('WalletHistoryEntry').filter({ hasText: 'Нераспределённое' })).toContainText(
    'Виртуальный перевод',
  );
  await expect(row).toContainText('-10.28 EUR');
  await expect(row).toContainText('+1 234 RSD');
  await page.screenshot({ path: 'output/conversion/history-390.png', animations: 'disabled' });
  const search = page.getByTestId('WalletDetails').getByPlaceholder('Поиск', { exact: true });
  for (const label of ['Виртуальный перевод', 'Виртуальная конвертация']) {
    await search.fill(label.toLowerCase());
    await expect(page.getByTestId('WalletHistoryEntry')).toHaveCount(1);
    await expect(page.getByTestId('WalletHistoryEntry').getByText(label, { exact: true })).toBeVisible();
  }
  await search.clear();
  await openOverview(page);
  const eur = await expand(page);
  await expect(eur.locator('summary')).toContainText('810.28');
  await expect(eur.locator('[data-account-id=a]')).toContainText('610.28');
  await expect(eur.getByTestId('UnallocatedUnattributed')).toContainText('-100');
  const rsd = await expand(page, 'RSD');
  await expect(rsd.locator('summary')).toContainText('118 766');
  await expect(rsd.locator('[data-account-id=rsd]')).toContainText('118 766');
  await expect(rsd.getByTestId('UnallocatedUnattributed')).toHaveCount(0);
  await page.goto('/wallets?wallet=alice');
  await row.click();
  await expect(credit).toHaveValue('1234');
  await expect(page.getByTestId('ConversionSourceAccountSelect')).toContainText('Карта EUR');
  await expect(page.getByTestId('ConversionTargetAccountSelect')).toContainText('Карта RSD');
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await debit.fill('10.30');
  await expect(credit).toHaveValue('1234');
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers).toHaveLength(2);
  expect(data.walletTransfers.find((item: { conversion?: unknown }) => item.conversion)).toMatchObject({
    amount: 10.3,
    currency: 'EUR',
    conversion: { walletId: 'alice', currency: 'RSD', amount: 1234, sourceAccountId: 'a', targetAccountId: 'rsd' },
  });
  expect(data.operations).toHaveLength(4);
  await page.goto('/wallets?wallet=alice');
  await row.click();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(row).toHaveCount(0);
  await expect(wallet).toContainText('-1 234 RSD');
  await expect(wallet).toContainText('500 EUR');
});

test('switches modes on new and existing transfers, keeping the draft and replacing the original record', async ({
  page,
}) => {
  await seed(page);
  await page.goto('/wallets/transfer?wallet=alice');
  const convert = page.getByTestId('WalletTransferType.Button.conversion');
  const redistribute = page.getByTestId('WalletTransferType.Button.transfer');
  await page.locator('[name=wallet-amount]').fill('15');
  await convert.click();
  await expect(page.getByText('Курс не задан.', { exact: false })).toBeVisible();
  await page.locator('[name=conversion-debit]').fill('3');
  await page.locator('[name=conversion-credit]').fill('350');
  await redistribute.click();
  await expect(page.locator('[name=wallet-amount]')).toHaveValue('15');
  await convert.click();
  await expect(page.locator('[name=conversion-credit]')).toHaveValue('350');
  await page.goto('/wallets/transfer?wallet=alice&transfer=legacy', { waitUntil: 'networkidle' });
  await pickAccount(page, 'Карта EUR');
  await convert.click();
  await page.locator('[name=conversion-debit]').fill('5');
  await selectCurrency(page, 'USD', page.locator('[data-field=conversion-target]'));
  await expect(page.getByText(/Нет активного счёта в USD/)).toBeVisible();
  await selectCurrency(page, 'RSD', page.locator('[data-field=conversion-target]'));
  await pickAccount(page, 'Наличные EUR', 'ConversionSourceAccountSelect');
  await page.locator('[name=conversion-credit]').fill('600');
  await save(page);
  const wallet = page.getByTestId('WalletCard').filter({ hasText: 'Алексей' });
  await expect(wallet).toContainText('395 EUR');
  await expect(wallet).toContainText('600 RSD');
  const data = await exported(page);
  expect(data.walletTransfers).toHaveLength(1);
  expect(data.walletTransfers[0]).toMatchObject({
    id: 'legacy',
    conversion: { currency: 'RSD', amount: 600, sourceAccountId: 'b', targetAccountId: 'rsd' },
  });
  expect(data.walletTransfers[0].unallocatedAccountId).toBeUndefined();
  expect(data.walletTransfers[0].toWalletId).toBeUndefined();
  await page.goto('/wallets/transfer?wallet=alice&transfer=legacy');
  await redistribute.click();
  await pickWallet(page, false, 'Мария');
  await save(page);
  const final = await exported(page);
  expect(final.walletTransfers).toHaveLength(1);
  expect(final.walletTransfers[0]).toMatchObject({ id: 'legacy', fromWalletId: 'alice', toWalletId: 'bob', amount: 5 });
  expect(final.walletTransfers[0].conversion).toBeUndefined();
});

test('only the wallet with multiple balances grows when the other field is empty', async ({ page }) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      ...backup,
      walletTransfers: ['EUR', 'RSD', 'USD'].map((currency) => ({
        ...backup.walletTransfers[0],
        id: currency,
        currency,
      })),
    }),
  );
  await page.goto('/wallets?wallet=alice', { waitUntil: 'networkidle' });
  await page.getByTestId('WalletCard').first().getByRole('link', { name: 'Перераспределить' }).click();
  const from = page.getByTestId('SourceWalletSelect').getByRole('button');
  const to = page.getByTestId('DestinationWalletSelect').getByRole('button');
  const swap = page.getByTestId('SwapTransferButton');
  await expect(from).toContainText('100 USD');
  await expect(to).toContainText('Выберите кошелёк');
  const compact = await to.evaluate((el) => el.getBoundingClientRect().height);
  const expanded = await from.evaluate((el) => el.getBoundingClientRect().height);
  expect(expanded).toBeGreaterThan(compact);
  await page.screenshot({ path: 'output/conversion/wallet-source-390.png', animations: 'disabled' });
  await swap.click();
  await expect(from).toContainText('Выберите кошелёк');
  await expect(to).toContainText('Алексей');
  await page.screenshot({ path: 'output/conversion/wallet-destination-390.png', animations: 'disabled' });
  expect(await from.evaluate((el) => el.getBoundingClientRect().height)).toBe(compact);
  expect(await to.evaluate((el) => el.getBoundingClientRect().height)).toBe(expanded);
});

test('swaps wallet endpoints without treating an empty choice as unallocated or clearing the draft', async ({
  page,
}) => {
  await seed(page);
  await page.getByTestId('WalletCard').first().getByRole('link', { name: 'Перераспределить' }).click();
  const swap = page.getByRole('button', { name: 'Поменять местами' });
  const from = page.getByTestId('SourceWalletSelect');
  const to = page.getByTestId('DestinationWalletSelect');
  await page.locator('[name=wallet-amount]').fill('25');
  await page.locator('[name=wallet-comment]').fill('Бюджет на месяц');
  await page.locator('[name=wallet-comment]').blur();
  const layout = async () => ({
    from: await from.getByRole('button').boundingBox(),
    to: await to.getByRole('button').boundingBox(),
    swap: await swap.boundingBox(),
  });
  const before = await layout();
  expect(before.from?.height).toBe(before.to?.height);
  await page.screenshot({ path: 'output/conversion/compact-before-390.png', animations: 'disabled' });
  await swap.click();
  await expect(from).toContainText('Выберите кошелёк');
  await expect(to).toContainText('Алексей');
  expect(await layout()).toEqual(before);
  await page.screenshot({ path: 'output/conversion/compact-after-390.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  const warning = page.getByRole('alert').filter({ hasText: 'Выберите, откуда перевести деньги.' });
  await expect(warning).toBeVisible();
  await expect(warning).toBeHidden();
  await pickWallet(page, true, 'Мария');
  await swap.click();
  await expect(from).toContainText('Алексей');
  await expect(to).toContainText('Мария');
  await expect(page.locator('[name=wallet-amount]')).toHaveValue('25');
  await expect(page.locator('[name=wallet-comment]')).toHaveValue('Бюджет на месяц');
  await expect(page.getByTestId('UnallocatedAccountField')).toHaveCount(0);
  await page.screenshot({ path: 'output/conversion/wallet-swap-390.png', animations: 'disabled' });
  await save(page);
  const entry = page.getByTestId('WalletHistoryEntry').filter({ hasText: 'Бюджет на месяц' });
  await expect(entry).toContainText('Виртуальный перевод');
  await entry.click();
  await pickWallet(page, false, 'Нераспределённое');
  await pickAccount(page, 'Карта EUR');
  await swap.click();
  await expect(from).toContainText('Нераспределённое');
  await expect(to).toContainText('Алексей');
  await expect(page.getByTestId('UnallocatedAccountSelect')).toContainText('Карта EUR');
  await save(page);
  const data = await exported(page);
  expect(data.walletTransfers).toHaveLength(2);
  const transfer = data.walletTransfers.find((item: { comment?: string }) => item.comment === 'Бюджет на месяц');
  expect(transfer).toMatchObject({ toWalletId: 'alice', amount: 25, currency: 'EUR', unallocatedAccountId: 'a' });
  expect(transfer.fromWalletId).toBeUndefined();
});
