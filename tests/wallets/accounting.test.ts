import { test, expect } from '@tests/fixtures';
import { seedGuest, importMockDataAsync, moveSortItemUp, selectCurrency } from '@tests/helpers';
import { fileURLToPath } from 'node:url';

test.use({ locale: 'ru-RU' });
const backup = JSON.stringify({
  walletsEnabled: true,
  participants: [
    {
      id: 'alex',
      name: 'Алексей',
      accountsOrder: ['rsd', 'eur'],
      walletsOrder: ['alex-wallet', 'maria-wallet', 'holiday'],
    },
    {
      id: 'maria',
      name: 'Мария',
      accountsOrder: ['eur', 'rsd'],
      walletsOrder: ['maria-wallet', 'alex-wallet', 'holiday'],
      allocationPreset: 'equal',
    },
  ],
  virtualWallets: [
    { id: 'alex-wallet', name: 'Алексей', participantId: 'alex' },
    { id: 'maria-wallet', name: 'Мария', participantId: 'maria' },
    { id: 'holiday', name: 'Отпуск' },
  ],
  walletTransfers: [],
  categories: [
    { id: 'income', name: 'Зарплата', type: 'IN' },
    { id: 'rent', name: 'Аренда', type: 'OUT' },
  ],
  accounts: [
    { id: 'rsd', name: 'Карта RSD', currency: 'RSD' },
    { id: 'eur', name: 'Счёт EUR', currency: 'EUR' },
  ],
  operations: [
    {
      id: 'salary',
      accountId: 'rsd',
      categoryId: 'income',
      date: '2026-11-01T09:00:00Z',
      amount: 200000,
      walletAllocation: {
        shares: [
          { walletId: 'alex-wallet', amount: 100000 },
          { walletId: 'maria-wallet', amount: 100000 },
        ],
      },
    },
  ],
  accountTags: [],
  operationTags: [],
  currencyRates: [],
  groupings: [],
  repeatings: [],
});

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  await page.clock.setSystemTime('2026-11-22T12:00:00Z');
  await seedGuest(page, backup, 'alex');
  await page.goto('/wallets');
});

test('wallet settings persist the start section and respect direct links and disabled wallets', async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await page.goto('/settings/wallets');
  const accounts = page.getByTestId('StartSection.Button.accounts');
  const wallets = page.getByTestId('StartSection.Button.wallets');
  await expect(wallets).toHaveClass(/active/);
  await page.screenshot({ path: testInfo.outputPath('start-section.png'), animations: 'disabled' });
  await accounts.click();
  await expect(accounts).toHaveClass(/active/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/accounts(?:[?]|$)/, { timeout: 15000 });
  await page.goto('/wallets?wallet=holiday');
  await expect(page.getByTestId('WalletAddExpense')).toBeVisible();
  await page.goto('/settings/wallets');
  await expect(accounts).toHaveClass(/active/);
  await wallets.click();
  await expect(wallets).toHaveClass(/active/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/wallets\?wallet=alex-wallet$/, { timeout: 15000 });
  await page.goto('/settings/wallets');
  await expect(page.getByTestId('EnableWallets')).toBeChecked();
  await page.getByTestId('EnableWallets').uncheck();
  await expect(wallets).toHaveCount(0);
  await page.goto('/');
  await expect(page).toHaveURL(/\/accounts(?:[?]|$)/, { timeout: 15000 });
});

test('participants, shared expense, holiday contributions, reload and export', async ({ page }, testInfo) => {
  await expect(page.getByTestId('MenuItem')).toHaveText(['Долги', 'Счета', 'Кошельки', 'Аналитика', 'Настройки']);
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Алексей' })).toContainText('100\u00a0000');
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('link', { name: /Алексей/ })
    .click();
  await page.getByTestId('WalletAddExpense').click();
  await expect(page.getByTestId('SourceAccountSelect')).toContainText('Карта RSD');
  await page.locator('input[name=amount]').fill('10000');
  await page.getByTestId('WalletAllocationMode.Button.shared').click();
  await page.getByTestId('WalletAllocationMode.Button.custom').click();
  await expect(page.getByTestId('WalletAllocation').locator('input[type=number]')).toHaveCount(2);
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('5000');
  await page.getByTestId('CategorySelect.Item').first().click();
  await page.locator('input[name=comment]').fill('Общая покупка');
  await page.screenshot({ path: testInfo.outputPath('shared-expense-390.png'), fullPage: true });
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('WalletDetails')).toBeVisible();
  await expect(
    page.getByTestId('WalletCard').filter({ hasText: 'Алексей' }).getByTestId('WalletBalance'),
  ).toContainText('95\u00a0000');
  await expect(page.getByTestId('WalletHistoryEntry').filter({ hasText: 'Общая покупка' })).toContainText('5\u00a0000');
  await page.goto('/wallets?wallet=holiday');
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Отпуск' })
    .getByRole('link', { name: 'Перераспределить', exact: true })
    .click();
  await page.getByTestId('SourceWalletSelect').getByRole('button').click();
  await page.getByTestId('SourceWalletSelect.Portal').getByRole('button', { name: 'Алексей', exact: true }).click();
  await page.getByTestId('DestinationWalletSelect').getByRole('button').click();
  await page.getByTestId('DestinationWalletSelect.Portal').getByRole('button', { name: 'Отпуск', exact: true }).click();
  await page.locator('[name=wallet-amount]').fill('20000');
  await page.getByTestId('WalletCurrencyButton').click();
  await selectCurrency(page, 'RSD');
  expect(
    await page.getByTestId('WalletTransferForm').evaluate((form) =>
      Array.from((form as HTMLFormElement).elements)
        .map((element) => ({
          name: (element as HTMLInputElement).name,
          valid: (element as HTMLInputElement).validity?.valid,
          message: (element as HTMLInputElement).validationMessage,
        }))
        .filter((element) => element.valid === false),
    ),
  ).toEqual([]);
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletContribution')).toContainText('Алексей');
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Отпуск' }).getByTestId('WalletBalance')).toContainText(
    '20\u00a0000',
  );
  await page.reload();
  await expect(page.getByTestId('WalletContribution')).toContainText('20\u00a0000');
  await page.screenshot({ path: testInfo.outputPath('holiday-contributions-390.png'), fullPage: true });
  await page.goto('/settings/import-export');
  await page.getByTestId('ShowExportTextAreaButton').click();
  const saved = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(saved.virtualWallets).toHaveLength(3);
  expect(saved.walletTransfers).toHaveLength(1);
  expect(saved.operations).toHaveLength(2);
  expect(saved.operations[0]).not.toHaveProperty('account');
  expect(saved.operations[0]).not.toHaveProperty('category');
  expect(
    saved.operations
      .find((op: { comment: string }) => op.comment === 'Общая покупка')
      .walletAllocation.shares.map((s: { amount: number }) => s.amount),
  ).toEqual([5000, 5000]);
});

test('currency conversion uses both wallet balances and participant defaults', async ({ page }, testInfo) => {
  await page.goto('/transactions/create?type=TRANSFER');
  await page.getByTestId('DestinationAccountSelect').click();
  await page.getByTestId('DestinationAccountSelect.Portal').getByText('Счёт EUR', { exact: true }).click();
  await page.locator('input[name=amount]').fill('120000');
  await page.locator('input[name=destinationAmount]').fill('1000');
  await page.getByTestId('WalletAllocationMode.Button.shared').click();
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  await page.goto('/wallets?wallet=alex-wallet');
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Алексей' })).toContainText('40\u00a0000');
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Алексей' })).toContainText('500\u00a0EUR');
  const conversion = page.getByTestId('WalletHistoryEntry').filter({ hasText: '60\u00a0000' });
  await expect(conversion).toHaveCount(1);
  await expect(conversion).toContainText('60\u00a0000');
  await expect(conversion).toContainText('500');
  await page.screenshot({ path: testInfo.outputPath('wallet-currency-exchange-390.png'), fullPage: true });
  await page.goto('/settings/participants');
  await page.getByTestId('ParticipantPicker').selectOption('maria');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.goto('/');
  await expect(page).toHaveURL(/wallet=maria-wallet/);
  await page.getByTestId('WalletAddExpense').click();
  await expect(page.getByTestId('SourceAccountSelect')).toContainText('Счёт EUR');
  await page.locator('input[name=amount]').fill('1000');
  await page.getByTestId('WalletAllocationMode.Button.custom').click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('500');
  await expect(page.getByTestId('AllocationAmount.1')).toHaveValue('500');
  await page.getByTestId('CategorySelect.Item').first().click();
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  await page.goto('/wallets');
  await page.goto('/wallets?unallocated=1', { waitUntil: 'networkidle' });
  await expect(page.locator('[data-testid=UnallocatedCurrency][data-currency=EUR] summary')).toContainText('0');
  await page.reload();
  await page.goto('/settings/participants');
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('maria');
});

test('QR shortcut opens the scanner with bank account and allocation ready', async ({ page }, testInfo) => {
  await page.route('**/api/receipts/serbia', (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
  await page.goto('/wallets?wallet=alex-wallet');
  await page.getByTestId('WalletScanReceipt').click();
  await expect(page).toHaveURL(/scan-receipt=1/);
  await expect(page.getByTestId('ReceiptScanner')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('wallet-qr-390.png'), fullPage: true });
  await page
    .getByTestId('ReceiptPhotoInput')
    .setInputFiles(fileURLToPath(new URL('../../src/lib/receipts/fixtures/serbian-receipt.png', import.meta.url)));
  await expect(page.getByTestId('ReceiptPreview')).toContainText('525,70 RSD');
  await page.getByTestId('ReceiptScanner').getByRole('button', { name: 'Заполнить операцию', exact: true }).click();
  await expect(page.getByTestId('ReceiptScanner')).not.toBeVisible();
  await expect(page.getByTestId('SourceAccountSelect')).toContainText('Карта RSD');
  await expect(page.locator('input[name=amount]')).toHaveValue('525.7');
  await page.getByTestId('WalletAllocationMode.Button.custom').click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('525.7');
  await page.getByTestId('CategorySelect.Item').first().click();
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('WalletDetails')).toBeVisible();
  await expect(
    page.getByTestId('WalletCard').filter({ hasText: 'Алексей' }).getByTestId('WalletBalance'),
  ).toContainText('99\u00a0474.3');
});

test('create named profiles and wallets, personalize order, and disable the feature without losing data', async ({
  page,
}) => {
  await page.goto('/settings/participants');
  await page.getByRole('link', { name: 'Добавить участника', exact: true }).click();
  await page.locator('[name=participant-name]').fill('Дмитрий');
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('ParticipantForm')).not.toBeVisible();
  await page.getByTestId('ParticipantPicker').selectOption({ label: 'Дмитрий' });
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.goto('/settings/wallets');
  await page.getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  await page.locator('[name=wallet-name]').fill('Резерв Дмитрия');
  await page.locator('[name=wallet-owner]').selectOption({ label: 'Дмитрий' });
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletCard').first()).toContainText('Резерв Дмитрия');
  await page.goto('/settings/participants');
  await page.getByRole('link', { name: 'Редактировать Дмитрий', exact: true }).click();
  await expect(page.getByTestId('ParticipantPreferences')).toHaveCount(0);
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  await page.reload();
  await expect(page.getByTestId('ParticipantPicker').locator('option:checked')).toHaveText('Дмитрий');
  await page.goto('/settings/wallets');
  await expect(page.getByTestId('EnableWallets')).toBeChecked();
  await page.getByTestId('EnableWallets').uncheck();
  await expect(page.getByTestId('MenuItem')).toHaveText(['Долги', 'Категории', 'Счета', 'Аналитика', 'Настройки']);
  await expect(page.getByTestId('WalletCard')).toHaveCount(4);
  await page.goto('/');
  await expect(page).toHaveURL(/\/accounts/);
  await page.goto('/settings');
  await expect(page.locator('.list-group').getByRole('link', { name: 'Категории', exact: true })).toBeVisible();
});

test('swiping wallet cards changes history and archived wallets remain readable', async ({ page }) => {
  await page.getByTestId('WalletCards').evaluate((element) => element.scrollTo({ left: element.scrollWidth }));
  await expect(page).toHaveURL(/unallocated=1/);
  await expect(page.getByTestId('UnallocatedDetails')).toBeVisible();
  await page.goto('/settings/wallets');
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
    .click();
  await expect(page).toHaveURL(/\/wallets\/edit\?id=alex-wallet/);
  await page.getByRole('button', { name: 'Архивировать', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await expect(page.getByTestId('ActiveWallets').getByTestId('WalletCard')).toHaveCount(2);
  await page.goto('/wallets?wallet=alex-wallet');
  await expect(page.getByTestId('WalletHistoryEntry')).toHaveCount(1);
  await expect(page.getByTestId('WalletAddExpense')).toHaveCount(0);
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Алексей' })).toContainText('100\u00a0000');
});

test('wallet shows a single unsigned amount only for matching transfer shares', async ({ page }, testInfo) => {
  const data = JSON.parse(backup);
  data.accounts.push({ id: 'cash', name: 'Наличные', currency: 'RSD' });
  for (const [id, received] of [
    ['equal', 75000],
    ['changed', 60000],
  ] as const) {
    for (const incoming of [false, true]) {
      const amount = incoming ? received : 75000;
      data.operations.push({
        id: id + (incoming ? '-in' : '-out'),
        linkedTransactionId: id + (incoming ? '-out' : '-in'),
        accountId: incoming ? 'cash' : 'rsd',
        categoryId: incoming ? '00000000-0001-0001-b91e-1a1822f82ab9' : '00000000-0001-0002-8ff6-187bca92f3f9',
        amount: 150000,
        date: '2026-11-22T09:00:00Z',
        walletAllocation: {
          shares: [
            { walletId: 'alex-wallet', amount },
            { walletId: 'maria-wallet', amount: 150000 - amount },
          ],
        },
      });
    }
  }
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  const equal = page.locator('[data-id="equal-out"]');
  await expect(equal.locator('.amount')).toHaveText(['75 000 RSD']);
  await expect(equal.locator('.amount')).toHaveCSS('color', await equal.evaluate((el) => getComputedStyle(el).color));
  await expect(page.locator('[data-id="changed-out"] .amount')).toHaveText(['-75 000 RSD', '+60 000 RSD']);
  await equal.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('wallet-transfer.png'), animations: 'disabled' });
});

test('wallets match account counters and day headers, totaling only wallet spending shares', async ({ page }) => {
  const data = JSON.parse(backup);
  const split = (amount: number) => ({
    shares: [
      { walletId: 'alex-wallet', amount },
      { walletId: 'maria-wallet', amount },
    ],
  });
  const date = '2026-11-22T09:00:00Z';
  data.accounts[0].showReceiptScanButton = true;
  data.operations.push(
    { id: 'dinner', accountId: 'rsd', categoryId: 'rent', amount: 10000, date, walletAllocation: split(5000) },
    { id: 'lunch', accountId: 'rsd', categoryId: 'rent', amount: 3000, date, walletAllocation: split(1500) },
    { id: 'eur-rent', accountId: 'eur', categoryId: 'rent', amount: 900, date, walletAllocation: split(450) },
    {
      id: 'exchange-out',
      accountId: 'rsd',
      categoryId: '00000000-0001-0002-8ff6-187bca92f3f9',
      amount: 120000,
      date,
      linkedTransactionId: 'exchange-in',
      walletAllocation: split(60000),
    },
    {
      id: 'exchange-in',
      accountId: 'eur',
      categoryId: '00000000-0001-0001-b91e-1a1822f82ab9',
      amount: 1000,
      date,
      linkedTransactionId: 'exchange-out',
      walletAllocation: split(500),
    },
    {
      id: 'excluded',
      accountId: 'rsd',
      categoryId: 'rent',
      amount: 1000,
      date,
      excludeFromAnalysis: true,
      walletAllocation: split(500),
    },
  );
  data.walletTransfers.push({
    id: 'saving',
    currency: 'RSD',
    fromWalletId: 'alex-wallet',
    toWalletId: 'holiday',
    amount: 10000,
    date,
  });
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('OperationsHeader')).toContainText('7 шт.');
  const days = page.getByTestId('WalletDayGroup');
  await expect(days).toHaveCount(2);
  await expect(page.getByTestId('WalletLinkedAmount')).toContainText('EUR');
  await expect(days.first()).toContainText('22 ноября 2026, воскресенье');
  await expect(days.first().getByTestId('DayExpenses')).toHaveText('-6\u00a0500\u00a0RSD-450\u00a0EUR');
  await expect(days.last().getByTestId('DayExpenses')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/12-wallet-day-totals.png', animations: 'disabled' });
  await page.goto('/accounts?account-card=rsd', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('OperationsHeader')).toContainText('5 шт.');
  await expect(page.getByTestId('DayExpenses').first()).toHaveText('-13\u00a0000\u00a0RSD');
  await page.screenshot({ path: 'output/virtual-wallets/13-account-day-totals.png', animations: 'disabled' });
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Поиск', { exact: true }).fill('Аренда');
  await expect(page.getByTestId('OperationsHeader')).toContainText('4 шт.');
});

test('create a wallet directly from the wallet header', async ({ page }) => {
  await page.getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  const form = page.getByTestId('WalletForm');
  await expect(form).toBeVisible();
  await form.locator('input[name="wallet-name"]').fill('На дом');
  await form.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(form).toHaveCount(0);
  await page.goto('/wallets', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'На дом' })).toBeAttached();
});

test('card options open a separate editor, archive, restore and delete without changing bank operations', async ({
  page,
}) => {
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletCard')).toHaveCount(3);
  await expect(page.getByTestId('WalletForm')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/16-settings-wallet-cards.png', animations: 'disabled' });
  const openEditor = async (name: string, archived = false) => {
    if (archived) await page.getByTestId('ArchivedWallets').locator('summary').click();
    await page
      .getByTestId('WalletCard')
      .filter({ hasText: name })
      .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
      .click();
    await expect(page).toHaveURL(/\/wallets\/edit\?id=alex-wallet/);
    await expect(page.getByTestId('EnableWallets')).toHaveCount(0);
  };
  await openEditor('Алексей');
  await expect(page.getByRole('button', { name: 'Удалить', exact: true })).toHaveCount(0);
  await page.locator('[name=wallet-name]').fill('Личный бюджет');
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await openEditor('Личный бюджет');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[name=wallet-name]')).toHaveValue('Личный бюджет');
  await page.screenshot({ path: 'output/virtual-wallets/17-edit-wallet-page.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Архивировать', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await expect(page.getByTestId('ActiveWallets').getByTestId('WalletCard')).toHaveCount(2);
  await openEditor('Личный бюджет', true);
  await page.getByRole('button', { name: 'Восстановить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await expect(page.getByTestId('ActiveWallets').getByTestId('WalletCard')).toHaveCount(3);
  await openEditor('Личный бюджет');
  await page.getByRole('button', { name: 'Архивировать', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await openEditor('Личный бюджет', true);
  await page.screenshot({ path: 'output/virtual-wallets/18-archived-wallet-editor.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  const confirmation = page.getByTestId('DeleteWalletConfirmation');
  await expect(confirmation.locator('button')).toHaveText(['Отмена', 'Удалить']);
  await confirmation.getByRole('button', { name: 'Отмена', exact: true, includeHidden: true }).click();
  await expect(page.getByTestId('WalletForm')).toBeVisible();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await confirmation.getByRole('button', { name: 'Удалить', exact: true, includeHidden: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await expect(page.getByTestId('WalletCard')).toHaveCount(2);
  await page.goto('/accounts?account-card=rsd', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('TransactionListItem')).toHaveCount(1);
  await expect(page.getByTestId('OperationWalletAllocation')).toHaveAttribute(
    'aria-label',
    'Распределено между участниками: 50/50',
  );
});

test('create page supports cancel and main-card editing returns to wallet history', async ({ page }) => {
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\/create/);
  await expect(page.getByTestId('WalletCard')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/19-create-wallet-page.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await expect(page.getByTestId('WalletCard')).toHaveCount(3);
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
    .click();
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\?wallet=alex-wallet$/);
  await page.goto('/wallets/edit?id=missing', { waitUntil: 'networkidle' });
  await expect(page.getByText('Кошелёк не найден', { exact: true })).toBeVisible();
  await expect(page.getByTestId('WalletForm')).toHaveCount(0);
});

test('participant dropdown selects device profiles and avatar rows open editors without changing the selection', async ({
  page,
}) => {
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('ParticipantRow')).toHaveCount(2);
  await expect(page.getByTestId('ParticipantAvatar')).toHaveCount(2);
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('alex');
  await expect(page.locator('[data-testid=ParticipantRow][data-id=alex]')).toHaveClass(/selected/);
  await expect(page.locator('[data-testid=ParticipantRow][data-id=alex] strong')).toHaveText('Алексей');
  await page.screenshot({ path: 'output/virtual-wallets/36-participants-list.png', animations: 'disabled' });
  await page.getByRole('link', { name: 'Редактировать Мария', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants\/edit\?id=maria$/);
  await page.locator('[name=participant-name]').fill('Мария Иванова');
  await expect(page.locator('[name=participant-currency]')).toHaveCount(0);
  await page.locator('[name=allocation-preset]').selectOption('other');
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('alex');
  await page.getByRole('link', { name: 'Редактировать Мария Иванова', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants\/edit\?id=maria$/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[name=participant-currency]')).toHaveCount(0);
  await expect(page.locator('[name=allocation-preset]')).toHaveValue('other');
  await page.screenshot({ path: 'output/virtual-wallets/37-participant-editor.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await page.getByTestId('ParticipantPicker').selectOption('maria');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('maria');
  await page.getByTestId('ParticipantPicker').selectOption('');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('');
});

test('deleting the selected participant preserves wallets, bank operations and contribution names after reload', async ({
  page,
}) => {
  const data = JSON.parse(backup);
  data.walletTransfers.push({
    id: 'saved-by-alex',
    currency: 'RSD',
    amount: 10000,
    date: '2026-11-21T10:00:00Z',
    fromWalletId: 'alex-wallet',
    toWalletId: 'holiday',
    contributorParticipantId: 'alex',
  });
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Редактировать Алексей', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  const confirmation = page.getByTestId('DeleteParticipantConfirmation');
  await expect(confirmation.locator('button')).toHaveText(['Отмена', 'Удалить']);
  await confirmation.getByRole('button', { name: 'Отмена', exact: true, includeHidden: true }).click();
  await expect(page.getByTestId('ParticipantForm')).toBeVisible();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await confirmation.getByRole('button', { name: 'Удалить', exact: true, includeHidden: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  await expect(page.getByTestId('ParticipantRow')).toHaveCount(1);
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('ParticipantRow')).toHaveCount(1);
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletCard')).toHaveCount(3);
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Алексей' })).toContainText('90\u00a0000');
  await page.goto('/wallets?wallet=holiday', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletContribution')).toContainText('Алексей');
  await page.goto('/settings/import-export');
  await page.getByTestId('ShowExportTextAreaButton').click();
  const backupAfterDeletion = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(backupAfterDeletion.participants).toContainEqual(
    expect.objectContaining({ id: 'alex', name: 'Алексей', deleted: true }),
  );
  await page.goto('/accounts?account-card=rsd', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('TransactionListItem')).toHaveCount(1);
  await page.goto('/settings/participants');
  await page.getByTestId('ParticipantPicker').selectOption('maria');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('maria');
  await page.goto('/transactions/create?type=OUT', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletAllocationMode.Button.self')).toHaveClass(/active/);
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await page.getByRole('link', { name: 'Редактировать Мария', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await page
    .getByTestId('DeleteParticipantConfirmation')
    .getByRole('button', { name: 'Удалить', exact: true, includeHidden: true })
    .click();
  await expect(page.getByTestId('ParticipantRow')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/38-participants-empty.png', animations: 'disabled' });
  await page.getByRole('link', { name: 'Добавить участника', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants\/create$/);
  await expect(page.getByTestId('ParticipantRow')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/39-create-participant.png', animations: 'disabled' });
  await page.locator('[name=participant-name]').fill('Иван');
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('ParticipantRow')).toContainText('Иван');
  await expect(page.getByTestId('ParticipantPicker').locator('option:checked')).toHaveText('Иван');
});

test('main currency is saved per participant from Settings through the shared picker', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/settings', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Основная валюта/ }).click();
  const form = page.getByTestId('MainCurrencyForm');
  await expect(page.getByTestId('MainCurrencyParticipant')).toHaveText('Алексей');
  await selectCurrency(page, 'SEK', form.getByTestId('CurrencyField'));
  await expect(form.locator('input[name=currency]')).toHaveValue('SEK');
  await form.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole('button', { name: /Основная валюта/ }).click();
  await expect(form.locator('input[name=currency]')).toHaveValue('SEK');
  await selectCurrency(page, 'GBP', form.getByTestId('CurrencyField'));
  await form.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole('button', { name: /Основная валюта/ }).click();
  await expect(form.locator('input[name=currency]')).toHaveValue('SEK');
  await form.getByRole('button', { name: 'Отмена', exact: true }).click();
  await page.goto('/settings/participants');
  await page.getByTestId('ParticipantPicker').selectOption('maria');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.goto('/settings', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Основная валюта/ }).click();
  await expect(page.getByTestId('MainCurrencyParticipant')).toHaveText('Мария');
  await expect(form.locator('input[name=currency]')).not.toHaveValue('SEK');
  await selectCurrency(page, 'EUR', form.getByTestId('CurrencyField'));
  await form.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(form).toHaveCount(0);
  await page.goto('/settings/participants');
  await page.getByTestId('ParticipantPicker').selectOption('alex');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.goto('/settings/participants/edit?id=alex', { waitUntil: 'networkidle' });
  const profile = page.getByTestId('ParticipantForm');
  await expect(profile.locator('[name=currency]')).toHaveValue('SEK');
  await profile.getByTestId('CurrencyField').click();
  await page.getByRole('tab', { name: 'Криптовалюты', exact: true }).click();
  await selectCurrency(page, 'USDT');
  await expect(profile.locator('[name=participant-name]')).toHaveValue('Алексей');
  await profile.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  await page.goto('/settings', { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Основная валюта/ }).click();
  await expect(form.locator('input[name=currency]')).toHaveValue('USDT');
});

test('personal sorting remains available and legacy hiding preferences do not hide accounts or wallets', async ({
  page,
}) => {
  test.setTimeout(90000);
  const data = JSON.parse(backup);
  data.participants[0].hiddenAccountIds = ['rsd', 'eur'];
  data.participants[0].hiddenWalletIds = ['alex-wallet', 'maria-wallet', 'holiday'];
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/accounts', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('AccountCard')).toHaveCount(2);
  await page.goto('/');
  await expect(page).toHaveURL(/\/wallets\?wallet=alex-wallet$/);
  await expect(page.getByTestId('WalletCard')).toHaveCount(3);
  await page.goto('/transactions/create?type=OUT', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('SourceAccountSelect')).toContainText('Карта RSD');
  await expect(page.getByTestId('WalletAllocationMode.Button.self')).toHaveClass(/active/);
  await page.getByTestId('SourceAccountSelect').getByRole('button').click();
  await expect(
    page.getByTestId('SourceAccountSelect.Portal').getByTestId('AccountSortList').locator(':scope > li'),
  ).toHaveCount(2);
  await page.getByTestId('SourceAccountSelect.Portal').getByRole('button', { name: 'Счёт EUR', exact: true }).click();
  await expect(page.getByTestId('SourceAccountSelect')).toContainText('Счёт EUR');
  const selectParticipant = async (id: string) => {
    await page.goto('/settings/participants');
    await page.getByTestId('ParticipantPicker').selectOption(id);
    await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  };
  const moveUp = (listId: string, id: string) => moveSortItemUp(page, listId, id);
  await page.goto('/accounts/list');
  await page.getByRole('button', { name: 'Сортировка счетов', exact: true }).click();
  await moveUp('AccountSortList', 'eur');
  await expect(page.getByRole('button', { name: 'Показать Карта RSD', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Карта RSD', exact: true })).toBeInViewport();
  await page.screenshot({ path: 'output/virtual-wallets/44-account-sort.png', animations: 'disabled' });
  await page.locator('.sorting').getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(page.getByTestId('AccountSortList').locator(':scope > li').first()).toHaveAttribute('data-id', 'rsd');
  await page.getByRole('button', { name: 'Сортировка счетов', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Скрыть Карта RSD', exact: true })).toHaveCount(0);
  await moveUp('AccountSortList', 'eur');
  await page.locator('.sorting').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).not.toHaveURL(/action=sort/);
  await page.reload();
  await expect(page.getByTestId('AccountSortList').locator(':scope > li').first()).toHaveAttribute('data-id', 'eur');
  await page.goto('/accounts');
  await expect(page.getByTestId('AccountCard')).toHaveCount(2);
  await page.goto('/analytics/accounts');
  await expect(page.getByRole('cell', { name: 'Карта RSD RSD', exact: true })).toBeVisible();
  await selectParticipant('maria');
  await page.goto('/accounts');
  await expect(page.getByTestId('AccountCard')).toHaveCount(2);
  await page.goto('/wallets');
  await page.getByRole('link', { name: 'Список кошельков', exact: true }).click();
  await expect(page.getByTestId('WalletListItem').first()).toContainText('Мария');
  await page.screenshot({ path: 'output/virtual-wallets/45-wallet-list.png', animations: 'disabled' });
  await selectParticipant('alex');
  await page.goto('/wallets/list');
  await page.getByRole('button', { name: 'Сортировка кошельков', exact: true }).click();
  await moveUp('WalletSortList', 'maria-wallet');
  await expect(page.getByRole('button', { name: 'Показать Алексей', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('WalletListItem').first()).toBeInViewport();
  await page.screenshot({ path: 'output/virtual-wallets/46-wallet-sort.png', animations: 'disabled' });
  await page.locator('.sorting-bar').getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(page.getByTestId('WalletListItem').first()).toHaveAttribute('data-id', 'alex-wallet');
  await page.getByRole('button', { name: 'Сортировка кошельков', exact: true }).click();
  await moveUp('WalletSortList', 'maria-wallet');
  await page.locator('.sorting-bar').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\/list$/);
  await page.reload();
  await expect(page.getByTestId('WalletListItem').first()).toHaveAttribute('data-id', 'maria-wallet');
  await page.goto('/wallets');
  await expect(page.getByTestId('WalletCard')).toHaveCount(3);
  await selectParticipant('maria');
  await page.goto('/wallets');
  await expect(page.getByTestId('WalletCard')).toHaveCount(3);
  await page.goto('/wallets/list');
  await page.getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  await page.getByRole('button', { name: 'Отмена', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\/list$/);
  await page.getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  await page.locator('[name=wallet-name]').fill('Новый резерв');
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\/list$/);
  await expect(page.getByTestId('WalletListItem').filter({ hasText: 'Новый резерв' })).toBeVisible();
});

test('reallocation is separate from settings, uses wallet previews and recent currencies, and preserves edited timestamps', async ({
  page,
}) => {
  test.setTimeout(60000);
  const data = JSON.parse(backup);
  for (const currency of ['USD', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NOK', 'SEK']) {
    data.accounts.push({ id: currency, name: currency, currency });
  }
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  const explanation = page.getByText(
    'Виртуальные кошельки позволяют распределить деньги со счетов без реальных операций. Они подходят для копилок или ведения бюджета на месяц.',
    { exact: true },
  );
  await expect(explanation).toBeVisible();
  const toggleBox = await page.getByTestId('EnableWallets').boundingBox();
  const hintBox = await explanation.boundingBox();
  const headingBox = await page.getByRole('heading', { name: 'Кошельки', exact: true }).boundingBox();
  expect(hintBox!.y).toBeGreaterThan(toggleBox!.y);
  expect(hintBox!.y + hintBox!.height).toBeLessThan(headingBox!.y);
  await expect(page.getByTestId('WalletTransferForm')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/51-wallet-settings-explanation.png', animations: 'disabled' });
  await page.getByTestId('UnallocatedCard').getByRole('link', { name: 'Перераспределить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\/transfer\?wallet=&from=settings$/);
  await expect(page.getByTestId('EnableWallets')).toHaveCount(0);
  await expect(page.getByTestId('ActiveWallets')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Отмена', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await page.goto('/wallets?wallet=holiday', { waitUntil: 'networkidle' });
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Отпуск' })
    .getByRole('link', { name: 'Перераспределить', exact: true })
    .click();
  await expect(page).toHaveURL(/\/wallets\/transfer\?wallet=holiday$/);
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Куда');
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Отпуск');
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Выберите кошелёк');
  await page.screenshot({
    path: 'output/virtual-wallets/81-transfer-empty-destination-390.png',
    animations: 'disabled',
  });
  await page.getByTestId('SourceWalletSelect').getByRole('button').click();
  const chooser = page.getByTestId('SourceWalletSelect.Portal');
  await expect(chooser.getByTestId('WalletListItem')).toHaveCount(4);
  await expect(chooser.getByRole('button', { name: 'Алексей', exact: true })).toContainText('100\u00a0000');
  await page.screenshot({ path: 'output/virtual-wallets/52-wallet-selector.png', animations: 'disabled' });
  await chooser.getByPlaceholder('Поиск', { exact: true }).fill('Алексей');
  await chooser.getByRole('button', { name: 'Алексей', exact: true }).click();
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Откуда');
  await page.getByTestId('DestinationWalletSelect').getByRole('button').click();
  await page.getByTestId('DestinationWalletSelect.Portal').getByRole('button', { name: 'Отпуск', exact: true }).click();
  await page.getByTestId('WalletCurrencyButton').click();
  await page.screenshot({ path: 'output/virtual-wallets/53-wallet-currencies.png', animations: 'disabled' });
  await selectCurrency(page, 'RSD');
  await page.locator('[name=wallet-amount]').fill('5000');
  await page.locator('[name=wallet-date]').fill('2026-11-21');
  await page.locator('[name=wallet-time]').fill('14:37');
  await page.locator('[name=wallet-comment]').fill('Перевод на отпуск');
  await expect(page.locator('[name=wallet-amount]')).toHaveValue('5000');
  await expect(page.locator('[name=wallet-comment]')).toHaveValue('Перевод на отпуск');
  await page.screenshot({ path: 'output/virtual-wallets/54-wallet-transfer-page.png', animations: 'disabled' });
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\?wallet=holiday$/);
  const entry = page.getByTestId('WalletHistoryEntry').filter({ hasText: 'Перевод на отпуск' });
  await expect(entry).toContainText('5\u00a0000');
  await entry.getByRole('button').click();
  await expect(page).toHaveURL(/\/wallets\/transfer\?transfer=/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('[name=wallet-date]')).toHaveValue('2026-11-21');
  await expect(page.locator('[name=wallet-time]')).toHaveValue('14:37');
  await page.locator('[name=wallet-time]').fill('15:42');
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\?wallet=holiday$/);
  await page.goto('/settings/import-export');
  await page.getByTestId('ShowExportTextAreaButton').click();
  const saved = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(saved.operations).toHaveLength(1);
  expect(saved.walletTransfers).toHaveLength(1);
  expect(saved.walletTransfers[0]).toMatchObject({
    date: '2026-11-21T12:42:00.000Z',
    amount: 5000,
    contributorParticipantId: 'alex',
  });
  await page.goto(`/settings/wallets?action=transfer&transfer=${saved.walletTransfers[0].id}`);
  await expect(page).toHaveURL(/\/wallets\/transfer\?transfer=/);
  await expect(page.locator('[name=wallet-time]')).toHaveValue('15:42');
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\?wallet=holiday$/);
  await expect(page.getByTestId('WalletHistoryEntry')).toHaveCount(0);
  await page.goto('/wallets/transfer?transfer=missing');
  await expect(page.getByText('Перераспределение не найдено', { exact: true })).toBeVisible();
  await expect(page.getByTestId('WalletTransferForm')).toHaveCount(0);
});

test('wallet dots open editing directly and icons support recommendations and custom sets', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
    .click();
  await expect(page).toHaveURL(/\/wallets\/edit\?id=alex-wallet/);
  await expect(page.getByTestId('WalletOptions')).toHaveCount(0);
  await page.getByTestId('WalletIconButton').click();
  const icons = page.getByTestId('WalletIconPicker');
  await page.screenshot({ path: 'output/virtual-wallets/55-wallet-icons.png', animations: 'disabled' });
  await icons.locator('[data-testid=IconChoice][data-id="mdi:piggy-bank-outline"]').click();
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
    .click();
  await page.getByTestId('WalletIconButton').click();
  await icons.getByText('Пользовательский', { exact: true }).click();
  await icons.locator('[name=icon]').fill('ion:people');
  await icons.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(icons).toHaveCount(0);
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await page.reload({ waitUntil: 'networkidle' });
  await page.screenshot({ path: 'output/virtual-wallets/56-custom-wallet-icon.png', animations: 'disabled' });
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
    .click();
  await page.getByTestId('WalletIconButton').click();
  await expect(icons.locator('[name=icon]')).toHaveValue('ion:people');
  await icons.locator('[name=icon]').fill('mdi:home-outline');
  await icons.getByRole('button', { name: 'Назад', exact: true }).click();
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/wallets$/);
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('button', { name: 'Редактировать кошелёк', exact: true })
    .click();
  await expect(page).toHaveURL(/\/wallets\/edit\?id=alex-wallet/);
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).toHaveURL(/\/wallets\?wallet=alex-wallet$/);
  await page.goto('/settings/import-export');
  await page.getByTestId('ShowExportTextAreaButton').click();
  const saved = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(saved.virtualWallets.find((wallet: { id: string }) => wallet.id === 'alex-wallet').icon).toBe('ion:people');
});

test('shared operation metadata shows outlined percentages and tags without a dot prefix in bank and wallet histories', async ({
  page,
}, testInfo) => {
  const data = JSON.parse(backup);
  data.accounts[0].name = 'Raiffeisen Динары';
  data.categories[1].name = 'Продукты';
  data.categories[1].icon = 'mdi:store';
  data.accounts.push({ id: 'yettel', name: 'Карта — Алексей', currency: 'RSD' });
  data.knownPlaces = [
    { id: 'work', name: 'Офис Янтаря', latitude: 44.84, longitude: 20.44 },
    { id: 'home', name: 'Дом', latitude: 44.8, longitude: 20.4 },
    { id: 'mall', name: 'ТЦ Стадион', latitude: 44.82, longitude: 20.42 },
    { id: 'long', name: 'Очень длинное название торгового центра на проспекте', latitude: 44.83, longitude: 20.43 },
    { id: 'office', name: 'Офис на проспекте', latitude: 44.81, longitude: 20.41 },
  ];
  data.debtContacts = [{ id: 'oleg', name: 'Олег' }];
  data.operationTags = [
    { id: 'food', name: 'Еда' },
    { id: 'family', name: 'Семья' },
  ];
  const operation = (id: string, comment: string, amounts: number[], extra = {}) => ({
    id,
    comment,
    accountId: 'rsd',
    categoryId: 'rent',
    amount: amounts.reduce((sum, amount) => sum + amount, 0),
    date: '2026-11-21T10:00:00Z',
    tagIds: ['food', 'family'],
    walletAllocation: {
      shares: amounts.map((amount, index) => ({ walletId: ['alex-wallet', 'maria-wallet', 'holiday'][index], amount })),
    },
    ...extra,
  });
  data.operations.push(
    operation('work', 'Магазин', [530, 530], {
      accountId: 'yettel',
      locationLat: 44.84,
      locationLng: 20.44,
      tagIds: [],
      date: '2026-11-21T11:30:00Z',
    }),
    operation('mall', 'Рода', [3627.27, 3627.26], {
      locationLat: 44.82,
      locationLng: 20.42,
      tagIds: [],
      date: '2026-11-21T11:00:00Z',
    }),
    operation('long', 'Магазин', [379, 379], {
      locationLat: 44.83,
      locationLng: 20.43,
      tagIds: [],
      date: '2026-11-21T10:30:00Z',
    }),
    operation('office', 'Общая покупка', [1032.5, 1032.5], {
      locationLat: 44.81,
      locationLng: 20.41,
      tagIds: [],
    }),
    operation('even', 'Поровну', [500, 500], { locationLat: 44.8, locationLng: 20.4 }),
    operation('uneven', 'Неравные доли', [367, 633], {
      locationLat: 44.8,
      locationLng: 20.4,
      debt: { kind: 'expense', shares: [{ contactId: 'oleg', amount: 200 }] },
    }),
    operation('thirds', 'Три кошелька', [1, 1, 1]),
    operation('personal', 'Личное с тегами', [1000], { locationLat: 44.8, locationLng: 20.4 }),
    operation('debt-tags', 'Долг с тегами', [1000], {
      debt: { kind: 'expense', shares: [{ contactId: 'oleg', amount: 200 }] },
    }),
  );
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/accounts?account-card=rsd', { waitUntil: 'networkidle' });
  const row = (id: string) => page.locator(`[data-testid=TransactionListItem][data-id="${id}"]`);
  const expectCompactTagGaps = async () => {
    for (const id of ['personal', 'even', 'debt-tags']) {
      const tags = row(id).locator('.tags');
      await expect(tags).toBeVisible();
      const gap = await tags.evaluate((element) => {
        const previous = element.previousElementSibling;
        if (!previous) throw new Error('Missing metadata before the tags');
        return element.getBoundingClientRect().left - previous.getBoundingClientRect().right;
      });
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(5);
    }
  };
  const expectPlaceLayout = async (id: string, clipped = false) => {
    const operationRow = row(id);
    await expect(operationRow.getByTestId('OperationPlaceName')).toBeVisible();
    const layout = await operationRow.evaluate((element) => {
      const place = element.querySelector<HTMLElement>('[data-testid=OperationPlaceName]');
      const ratio = element.querySelector<HTMLElement>('[data-testid=OperationWalletAllocation]');
      const amount = element.querySelector<HTMLElement>('.amount');
      if (!place || !ratio || !amount) throw new Error('Missing operation layout elements');
      return {
        clipped: place.scrollWidth > place.clientWidth,
        ratioRight: ratio.getBoundingClientRect().right,
        amountLeft: amount.getBoundingClientRect().left,
      };
    });
    expect(layout.clipped).toBe(clipped);
    expect(layout.ratioRight).toBeLessThan(layout.amountLeft);
    await expect(operationRow.getByTestId('OperationWalletAllocation')).toHaveText('50/50');
  };
  await expectPlaceLayout('mall');
  await expectPlaceLayout('office');
  await expectPlaceLayout('long', true);
  await expectCompactTagGaps();
  for (const [id, ratio] of [
    ['even', '50/50'],
    ['uneven', '37/63'],
    ['thirds', '34/33/33'],
  ]) {
    const indicator = row(id).getByTestId('OperationWalletAllocation');
    await expect(indicator).toHaveText(ratio);
    await expect(indicator).toHaveAttribute('aria-label', `Распределено между участниками: ${ratio}`);
    await expect(indicator.locator('svg path[fill=none][stroke=currentColor]')).not.toHaveCount(0);
    await expect(row(id).getByTestId('OperationMetadata')).not.toContainText(/·\s*#/);
    await expect(row(id).locator('.tag')).toHaveText(['#Еда', '#Семья']);
  }
  const combined = row('uneven').getByTestId('OperationMetadata');
  await expect(combined).toContainText(/Дом.*Олег.*37\/63.*#Еда/);
  const positions = await combined.evaluate((element) => {
    const place = element.querySelector('[data-testid=OperationPlaceName]')!.getBoundingClientRect();
    const debt = element.querySelector('[data-testid=TransactionDebtInfo]')!.getBoundingClientRect();
    const allocation = element.querySelector('[data-testid=OperationWalletAllocation]')!.getBoundingClientRect();
    return {
      place: place.x,
      debt: debt.x,
      allocation: allocation.x,
      right: allocation.right,
      containerRight: element.getBoundingClientRect().right,
      height: element.getBoundingClientRect().height,
      fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
    };
  });
  expect(positions.place).toBeLessThan(positions.debt);
  expect(positions.debt).toBeLessThan(positions.allocation);
  expect(positions.right).toBeLessThanOrEqual(positions.containerRight + 1);
  expect(positions.height).toBeLessThanOrEqual(positions.fontSize * 1.5);
  for (const id of ['personal', 'debt-tags']) {
    await expect(row(id).getByTestId('OperationWalletAllocation')).toHaveCount(0);
    await expect(row(id).getByTestId('OperationMetadata')).not.toContainText(/·\s*#/);
  }
  await page.screenshot({ path: 'output/virtual-wallets/59-shared-operation-ratios.png', animations: 'disabled' });
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await expect(row('mall').getByTestId('OperationPlaceName')).toHaveText('ТЦ Стадион');
  await expect(row('mall')).toContainText('Весь платёж: 7 254.53 RSD');
  await row('work').scrollIntoViewIfNeeded();
  await expectPlaceLayout('work');
  await expect(row('work').getByTestId('OperationPlaceName')).toHaveText('Офис Янтаря');
  for (const id of ['work', 'mall']) {
    const bounds = await row(id).evaluate((element) => {
      const header = element.querySelector<HTMLElement>('.header');
      const text = element.querySelector<HTMLElement>('.text');
      const money = element.querySelector<HTMLElement>('.amount')?.parentElement;
      if (!header || !text || !money) throw new Error('Missing operation columns');
      return {
        gap: money.getBoundingClientRect().left - text.getBoundingClientRect().right,
        headerFits: header.getBoundingClientRect().right <= text.getBoundingClientRect().right + 1,
        namesFit: [...header.querySelectorAll<HTMLElement>('.source, .destination')].every(
          (name) => name.scrollWidth <= name.clientWidth + 1,
        ),
        moneyFits: money.scrollWidth <= money.clientWidth + 1,
      };
    });
    expect(bounds.gap).toBeGreaterThan(0);
    expect(bounds.gap).toBeLessThanOrEqual(8);
    expect(bounds.headerFits).toBe(true);
    expect(bounds.moneyFits).toBe(true);
    if (id === 'work') expect(bounds.namesFit).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath('operation-location-width-390px.png'), animations: 'disabled' });
  await expectPlaceLayout('mall');
  await expectPlaceLayout('office');
  await expectPlaceLayout('long', true);
  await expectCompactTagGaps();

  await expect(row('even').getByTestId('OperationWalletAllocation')).toHaveText('50/50');
  await expect(row('uneven').getByTestId('OperationWalletAllocation')).toHaveText('37/63');
  await expect(row('even').getByTestId('OperationMetadata')).not.toContainText(/·\s*#/);
  await page.screenshot({ path: 'output/virtual-wallets/60-wallet-operation-ratios.png', animations: 'disabled' });
});

test('currency picker fills the mobile viewport and follows keyboard offsets', async ({ page, browserName }) => {
  test.setTimeout(60000);
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Алексей' })
    .getByRole('link', { name: 'Перераспределить', exact: true })
    .click();
  await page.evaluate(() => {
    const viewport = Object.assign(new EventTarget(), {
      width: window.innerWidth,
      height: window.innerHeight,
      offsetTop: 0,
      offsetLeft: 0,
    });
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
  });
  await page.getByTestId('WalletCurrencyButton').click();
  const dialog = page.getByRole('dialog', { name: 'Валюта', exact: true });
  const bounds = () => dialog.boundingBox();
  const resize = async (height: number, top: number, width = 390, left = 0, event = 'resize') => {
    await page.evaluate(
      ({ height, top, width, left, event }) => {
        Object.assign(window.visualViewport!, { height, width, offsetTop: top, offsetLeft: left });
        window.visualViewport!.dispatchEvent(new Event(event));
      },
      { height, top, width, left, event },
    );
  };
  await expect.poll(bounds).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await page.getByTestId('CurrencyPicker').locator('[name=currency-search]').focus();
  await resize(420, 0);
  await expect.poll(bounds).toEqual({ x: 0, y: 0, width: 390, height: 420 });
  await resize(360, 80, 390, 0, 'scroll');
  await expect.poll(bounds).toEqual({ x: 0, y: 80, width: 390, height: 360 });
  await page.screenshot({
    path: `output/virtual-wallets/65-currency-visible-viewport-${browserName}.png`,
    clip: { x: 0, y: 80, width: 390, height: 360 },
    animations: 'disabled',
  });
  await resize(220, 90, 320, 20);
  await expect.poll(bounds).toEqual({ x: 20, y: 90, width: 320, height: 220 });
  expect(await dialog.getByRole('tabpanel').evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
    true,
  );
  await selectCurrency(page, 'RSD');
  await expect(page.getByTestId('WalletCurrencyButton')).toHaveText('RSD');
  await resize(844, 0);
  await page.getByTestId('WalletCurrencyButton').click();
  await expect.poll(bounds).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.getByTestId('CurrencyPicker')).toHaveCount(0);
  await page.evaluate(() => Object.defineProperty(window, 'visualViewport', { value: null, configurable: true }));
  await page.getByTestId('WalletCurrencyButton').click();
  await page.setViewportSize({ width: 390, height: 600 });
  await expect.poll(bounds).toEqual({ x: 0, y: 0, width: 390, height: 600 });
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect.poll(async () => (await bounds())?.width).toBe(400);
  await dialog.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.getByTestId('CurrencyPicker')).toHaveCount(0);
});

for (const list of [
  {
    kind: 'accounts',
    path: '/accounts/list',
    label: 'Сортировка счетов',
    listId: 'AccountSortList',
    first: 'rsd',
    second: 'eur',
  },
  {
    kind: 'wallets',
    path: '/wallets/list',
    label: 'Сортировка кошельков',
    listId: 'WalletSortList',
    first: 'alex-wallet',
    second: 'maria-wallet',
  },
]) {
  test(`${list.kind} sorting toggles with save/discard confirmation only for a changed order`, async ({ page }) => {
    test.setTimeout(90000);
    await page.goto(list.path, { waitUntil: 'networkidle' });
    const toggle = page.getByRole('button', { name: list.label, exact: true });
    const rows = page.getByTestId(list.listId).locator(':scope > li');
    const dialog = page.getByTestId('UnsavedSortDialog');
    const moveUp = (id: string) => moveSortItemUp(page, list.listId, id);
    await toggle.click();
    await expect(page).toHaveURL(/action=sort/);
    await expect(page.getByRole('textbox', { name: '', exact: true })).toHaveCount(0);
    await toggle.click();
    await expect(page).not.toHaveURL(/action=sort/);
    await expect(dialog).toHaveCount(0);
    await expect(page.getByPlaceholder('Поиск', { exact: true })).toBeInViewport();
    await toggle.click();
    await moveUp(list.second);
    await toggle.click();
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(/action=sort/);
    await expect(rows.first()).toHaveAttribute('data-id', list.second);
    await page.screenshot({ path: `output/virtual-wallets/71-${list.kind}-unsaved-order.png`, animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/action=sort/);
    await expect(rows.first()).toHaveAttribute('data-id', list.second);
    await toggle.click();
    await dialog.getByRole('button', { name: 'Отменить изменения', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/action=sort/);
    await expect(rows.first()).toHaveAttribute('data-id', list.first);
    await toggle.click();
    await moveUp(list.second);
    await toggle.click();
    await dialog.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).not.toHaveURL(/action=sort/);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(rows.first()).toHaveAttribute('data-id', list.second);
    await toggle.click();
    await moveUp(list.first);
    await moveUp(list.second);
    await toggle.click();
    await expect(page).not.toHaveURL(/action=sort/);
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({
      path: `output/virtual-wallets/72-${list.kind}-sorting-closed.png`,
      animations: 'disabled',
    });
    await page.goto(list.kind === 'accounts' ? '/accounts?account-card=rsd' : '/wallets?wallet=alex-wallet', {
      waitUntil: 'networkidle',
    });
    await page
      .getByRole('link', { name: list.kind === 'accounts' ? 'Список счетов' : 'Список кошельков', exact: true })
      .click();
    await expect(page).toHaveURL(new RegExp(`${list.path}$`));
    await toggle.click();
    await moveUp(list.first);
    await page.getByRole('button', { name: 'Назад', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Отменить изменения', exact: true }).click();
    await expect(page).toHaveURL(
      list.kind === 'accounts' ? /\/accounts(?:\?account-card=rsd)?$/ : /\/wallets(?:\?wallet=alex-wallet)?$/,
    );
    await page.goto(list.path, { waitUntil: 'networkidle' });
    await expect(rows.first()).toHaveAttribute('data-id', list.second);
  });
}

test('compact allocation presets and partial amounts survive save and reload', async ({ page }) => {
  await page.goto('/transactions/create?type=OUT', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletAllocationMode.Button.self')).toHaveText('Алексей');
  await expect(page.getByTestId('WalletAllocationMode.Button.self')).toHaveClass(/active/);
  await expect(page.getByTestId('WalletAllocationMode.Button.other')).toHaveText('Мария');
  await expect(page.getByTestId('WalletAllocationSettings')).toHaveCount(0);
  await page.locator('input[name=amount]').fill('1000');
  await page.getByTestId('WalletAllocationMode.Button.other').click();
  await expect(page.getByTestId('WalletAllocationMode.Button.other')).toHaveClass(/active/);
  await page.getByTestId('WalletAllocationMode.Button.shared').click();
  await expect(page.getByTestId('WalletAllocationSettings')).toHaveCount(0);
  await page.screenshot({ path: 'output/virtual-wallets/76-allocation-presets.png', fullPage: true });
  await page.getByRole('button', { name: 'Настроить распределение', exact: true }).click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('500');
  await expect(page.getByTestId('AllocationAmount.1')).toHaveValue('500');
  await page.getByTestId('AllocationAmount.0.ClearButton').click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('');
  await page.getByTestId('AllocationAmount.0').fill('300');
  await page.getByTestId('AllocationAmount.1').fill('200');
  await expect(page.getByTestId('UnallocatedOperationAmount')).toContainText('500');
  await page.getByTestId('AllocationWallet.0').getByRole('button').click();
  await expect(
    page.getByTestId('AllocationWallet.0.Portal').getByRole('button', { name: 'Мария', exact: true }),
  ).toHaveCount(0);
  await page.getByTestId('AllocationWallet.0.Portal').getByRole('button', { name: 'Отпуск', exact: true }).click();
  await expect(page.getByTestId('AllocationWallet.0')).toContainText('Отпуск');
  await page.getByTestId('CategorySelect.Item').first().click();
  await page.locator('input[name=comment]').fill('Частичное распределение');
  await page.screenshot({ path: 'output/virtual-wallets/77-allocation-custom.png', fullPage: true });
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  const saved = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  const operation = saved.operations.find((op: { comment: string }) => op.comment === 'Частичное распределение');
  expect(operation.amount).toBe(1000);
  expect(operation.walletAllocation.shares).toEqual([
    { walletId: 'holiday', amount: 300 },
    { walletId: 'maria-wallet', amount: 200 },
  ]);
  await page.goto(`/transactions/edit?id=${operation.id}`, { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletAllocationSettings')).toBeVisible();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('300');
  await page.getByTestId('AllocationAmount.0').fill('900');
  await page.getByTestId('SaveTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).toBeVisible();
  await expect(page.getByTestId('UnallocatedOperationAmount')).toContainText('-100');
  await page.getByTestId('RemoveAllocation.1').click();
  await page.getByTestId('AllocationAmount.0.ClearButton').click();
  await page.getByTestId('SaveTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  const cleared = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(cleared.operations.find((op: { id: string }) => op.id === operation.id).walletAllocation).toBeUndefined();
});

test('partial conversion keeps the unallocated share in both currencies', async ({ page }) => {
  await page.goto('/transactions/create?type=TRANSFER', { waitUntil: 'networkidle' });
  await page.getByTestId('DestinationAccountSelect').click();
  await page.getByTestId('DestinationAccountSelect.Portal').getByText('Счёт EUR', { exact: true }).click();
  await page.locator('input[name=amount]').fill('120000');
  await page.locator('input[name=destinationAmount]').fill('1000');
  await page.getByTestId('WalletAllocationMode.Button.shared').click();
  await page.getByTestId('WalletAllocationMode.Button.custom').click();
  await page.getByTestId('AllocationAmount.0').fill('30000');
  await page.getByTestId('AllocationAmount.1').fill('30000');
  await expect(page.getByTestId('UnallocatedOperationAmount')).toContainText('60\u00a0000');
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  const saved = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(saved.operations).toHaveLength(3);
  const converted = saved.operations.find((op: { accountId: string }) => op.accountId === 'eur');
  expect(converted.amount).toBe(1000);
  expect(converted.walletAllocation.shares.map((share: { amount: number }) => share.amount)).toEqual([250, 250]);
});

test('expense opened for a shared savings wallet follows the amount until edited manually', async ({ page }) => {
  await page.goto('/transactions/create?type=OUT&walletId=holiday', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('AllocationWallet.0')).toContainText('Отпуск');
  await page.locator('input[name=amount]').fill('1000');
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('1000');
  await page.getByTestId('AllocationAmount.0').fill('300');
  await page.locator('input[name=amount]').fill('1200');
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('300');
  await expect(page.getByTestId('UnallocatedOperationAmount')).toContainText('900');
  await page.getByTestId('RemoveAllocation.0').click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveCount(0);
  await page.getByTestId('WalletAllocation').getByRole('button', { name: 'Добавить кошелёк', exact: true }).click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('1200');
});

test('wallet transfer requires a destination and distinguishes an explicit unallocated selection', async ({ page }) => {
  await page
    .getByTestId('WalletCard')
    .filter({ hasText: 'Мария' })
    .getByRole('link', { name: 'Перераспределить', exact: true })
    .click();
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Мария');
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Выберите кошелёк');
  await page.locator('[name=wallet-amount]').fill('500');
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletTransferForm')).toBeVisible();
  await expect(page.getByText('Выберите, куда перевести деньги.', { exact: true })).toBeVisible();
  await page.getByTestId('DestinationWalletSelect').getByRole('button').click();
  await page
    .getByTestId('DestinationWalletSelect.Portal')
    .getByRole('button', { name: 'Нераспределённое', exact: true })
    .click();
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Нераспределённое');
  await page.locator('[name=wallet-comment]').fill('В нераспределённое');
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletTransferForm')).not.toBeVisible();
  await page.getByTestId('WalletHistoryEntry').filter({ hasText: 'В нераспределённое' }).getByRole('button').click();
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Мария');
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Нераспределённое');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Нераспределённое');
  await page.goto('/wallets/transfer?wallet=', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Нераспределённое');
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Выберите кошелёк');
  await page.goto('/wallets/transfer?to=holiday', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('Алексей');
  await expect(page.getByTestId('DestinationWalletSelect')).toContainText('Отпуск');
});

test('swaps transfer accounts with their amounts and wallet splits when creating and editing', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/transactions/create?type=TRANSFER', { waitUntil: 'networkidle' });
  const swap = page.getByRole('button', { name: 'Поменять местами' });
  const from = page.getByTestId('SourceAccountSelect');
  const to = page.getByTestId('DestinationAccountSelect');
  const amount = page.locator('input[name=amount]');
  const received = page.locator('input[name=destinationAmount]');
  await swap.click();
  await expect(from).toContainText('Выберите счёт');
  await expect(to).toContainText('Карта RSD');
  await swap.click();
  await to.getByRole('button').click();
  await page.getByTestId('DestinationAccountSelect.Portal').getByText('Счёт EUR', { exact: true }).click();
  await amount.fill('1200');
  await received.fill('10');
  await page.getByTestId('WalletAllocationMode.Button.custom').click();
  await page.getByTestId('AllocationAmount.0').fill('501');
  await page.locator('input[name=comment]').fill('Обмен');
  await swap.click();
  await expect(from).toContainText('Счёт EUR');
  await expect(to).toContainText('Карта RSD');
  await expect(amount).toHaveValue('10');
  await expect(received).toHaveValue('1200');
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('4.18');
  await expect(page.getByTestId('TransactionForm')).toContainText('501 RSD');
  await swap.click();
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('501');
  await page.getByRole('checkbox', { name: 'Распределить полученные суммы так же', exact: true }).uncheck();
  await page.getByTestId('WalletAllocationMode.Button.other').last().click();
  await swap.click();
  await expect(page.getByTestId('WalletAllocationMode.Button.other').first()).toHaveClass(/active/);
  await expect(page.getByTestId('AllocationAmount.0')).toHaveValue('501');
  await page.screenshot({ path: 'output/conversion/account-swap-390.png', animations: 'disabled' });
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  async function exportedTransfer() {
    await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
    await page.getByTestId('ShowExportTextAreaButton').click();
    const data = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
    return data.operations.filter((op: { comment?: string }) => op.comment === 'Обмен');
  }
  const created = await exportedTransfer();
  expect(created).toHaveLength(2);
  const debit = created.find((op: { accountId: string }) => op.accountId === 'eur');
  expect(debit).toMatchObject({ amount: 10, walletAllocation: { shares: [{ walletId: 'maria-wallet', amount: 10 }] } });
  expect(created.find((op: { id: string }) => op.id === debit.linkedTransactionId)).toMatchObject({
    accountId: 'rsd',
    amount: 1200,
    walletAllocation: { shares: [{ walletId: 'alex-wallet', amount: 501 }] },
  });
  await page.goto('/transactions/edit?id=' + debit.linkedTransactionId, { waitUntil: 'networkidle' });
  await expect(from).toContainText('Счёт EUR');
  await swap.click();
  await expect(from).toContainText('Карта RSD');
  await expect(amount).toHaveValue('1200');
  await page.getByTestId('SaveTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).not.toBeVisible();
  const edited = await exportedTransfer();
  expect(edited).toHaveLength(2);
  expect(edited.find((op: { id: string }) => op.id === debit.id)).toMatchObject({
    accountId: 'rsd',
    amount: 1200,
    linkedTransactionId: debit.linkedTransactionId,
    walletAllocation: { shares: [{ walletId: 'alex-wallet', amount: 501 }] },
  });
});

test('sorting without a selected participant saves the shared order and preserves personal orders', async ({
  page,
}, info) => {
  const select = async (id: string) => {
    await page.goto('/settings/participants');
    const picker = page.getByTestId('ParticipantPicker');
    await picker.selectOption(id);
    await expect(picker).toBeEnabled();
    await page.goto('/accounts/list', { waitUntil: 'networkidle' });
  };
  await select('');
  const rows = page.getByTestId('AccountSortList').locator(':scope > li');
  await expect(rows).toHaveCount(2);
  const first = rows.first();
  const promoted = await rows.last().getAttribute('data-id');
  if (!promoted) throw new Error('Missing account id');
  const personal = promoted === 'eur' ? 'alex' : 'maria';
  await page.getByRole('button', { name: 'Сортировка счетов', exact: true }).click();
  await expect(page.getByTestId('SortingToolbar')).toContainText('Общий порядок');
  await moveSortItemUp(page, 'AccountSortList', promoted);
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('shared-sort-390.png'), animations: 'disabled' });
  await page.locator('.sorting').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page).not.toHaveURL(/action=sort/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(first).toHaveAttribute('data-id', promoted);
  await select(personal);
  await expect(first).toHaveAttribute('data-id', personal === 'alex' ? 'rsd' : 'eur');
  await select('');
  await expect(first).toHaveAttribute('data-id', promoted);
});
