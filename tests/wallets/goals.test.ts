import type { Page } from '@playwright/test';
import { test, expect } from '@tests/fixtures';
import { importMockDataAsync, selectCurrency } from '@tests/helpers';

test.use({ locale: 'ru-RU', actionTimeout: 10000 });
test.setTimeout(90000);
test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime('2026-11-30T12:00:00Z');
});
const goal = { amount: 1000, currency: 'EUR', targetDate: '2027-07-01' };
const backup = {
  walletsEnabled: true,
  participants: [
    { id: 'alex', name: 'Алексей', currency: 'RSD', walletsOrder: ['alex-wallet', 'maria-wallet', 'holiday'] },
    { id: 'maria', name: 'Мария', currency: 'RSD', walletsOrder: ['maria-wallet', 'alex-wallet', 'holiday'] },
  ],
  virtualWallets: [
    { id: 'alex-wallet', name: 'Алексей', participantId: 'alex' },
    { id: 'maria-wallet', name: 'Мария', participantId: 'maria' },
    { id: 'holiday', name: 'Отпуск', icon: 'mdi:airplane' },
  ],
  walletTransfers: [
    {
      id: 'alex-saving',
      fromWalletId: 'alex-wallet',
      toWalletId: 'holiday',
      currency: 'RSD',
      amount: 30000,
      date: '2026-11-20T10:00:00Z',
      contributorParticipantId: 'alex',
    },
    {
      id: 'maria-saving',
      fromWalletId: 'maria-wallet',
      toWalletId: 'holiday',
      currency: 'RSD',
      amount: 30000,
      date: '2026-11-20T10:00:00Z',
      contributorParticipantId: 'maria',
    },
    { id: 'eur-saving', toWalletId: 'holiday', currency: 'EUR', amount: 100, date: '2026-11-20T10:00:00Z' },
  ],
  accounts: [
    { id: 'rsd', name: 'Карта RSD', currency: 'RSD' },
    { id: 'eur', name: 'Евро', currency: 'EUR' },
  ],
  categories: [
    { id: 'income', name: 'Зарплата', type: 'IN' },
    { id: 'expense', name: 'Покупки', type: 'OUT' },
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
    { id: 'eur-income', accountId: 'eur', categoryId: 'income', date: '2026-11-01T09:00:00Z', amount: 1000 },
  ],
  currencyRates: [{ id: 'eur-rsd', cur1: 'EUR', cur2: 'RSD', rate: 120 }],
  accountTags: [],
  operationTags: [],
  groupings: [],
  repeatings: [],
};

async function seed(page: Page, withGoal = false, withRates = true) {
  const data = {
    ...backup,
    virtualWallets: backup.virtualWallets.map((wallet) =>
      wallet.id === 'holiday' && withGoal ? { ...wallet, goal } : wallet,
    ),
    currencyRates: withRates ? backup.currencyRates : [],
  };
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await page.getByTestId('ParticipantPicker').selectOption('alex');
  await expect(page.getByTestId('ParticipantPicker')).toBeEnabled();
  await page.goto('/wallets?wallet=holiday', { waitUntil: 'networkidle' });
}
const holiday = (page: Page) => page.getByTestId('WalletCard').filter({ hasText: 'Отпуск' });
async function exportData(page: Page) {
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  return JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
}
async function saveWallet(page: Page) {
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletForm')).toHaveCount(0);
}
async function selectGoalCurrency(page: Page, currency: string) {
  await selectCurrency(page, currency, page.getByTestId('WalletGoalCurrencyButton'));
}

test('an ordinary wallet gains an editable goal, survives reload and JSON import, and can return to an ordinary wallet', async ({
  page,
}) => {
  await seed(page);
  await expect(holiday(page).getByTestId('WalletGoalProgress')).toHaveCount(0);
  await holiday(page).getByRole('button', { name: 'Редактировать кошелёк', exact: true }).click();
  await page.getByLabel('Цель накопления', { exact: true }).check();
  await page.getByTestId('WalletGoalAmount').fill('-1');
  await page.getByTestId('WalletGoalDate').fill(goal.targetDate);
  await selectGoalCurrency(page, 'EUR');
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletForm')).toBeVisible();
  await page.getByTestId('WalletGoalAmount').fill('1000');
  await page.screenshot({ path: 'output/wallet-savings-goals/01-editor-390.png', fullPage: true });
  await saveWallet(page);
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('60%');
  await expect(holiday(page).getByTestId('WalletGoalSaved')).toContainText('600');
  await expect(holiday(page).getByTestId('WalletGoalRemaining')).toContainText('400');
  await expect(holiday(page).locator('time')).toHaveAttribute('datetime', goal.targetDate);
  await expect(
    page.getByTestId('WalletCard').filter({ hasText: 'Алексей' }).getByTestId('WalletGoalProgress'),
  ).toHaveCount(0);
  await page.screenshot({ path: 'output/wallet-savings-goals/02-progress-390.png', fullPage: true });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('60%');
  const saved = await exportData(page);
  expect(saved.virtualWallets.find((wallet: { id: string }) => wallet.id === 'holiday').goal).toEqual(goal);
  expect(saved.operations).toHaveLength(2);
  expect(saved.walletTransfers).toHaveLength(3);
  await importMockDataAsync(page, JSON.stringify(saved));
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('60%');
  await holiday(page).getByRole('button', { name: 'Редактировать кошелёк', exact: true }).click();
  await expect(page.getByTestId('WalletGoalAmount')).toHaveValue('1000');
  await expect(page.getByTestId('WalletGoalDate')).toHaveValue(goal.targetDate);
  await page.getByTestId('WalletGoalAmount').fill('1200');
  await page.getByTestId('WalletGoalDate').fill('');
  await saveWallet(page);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('50%');
  await expect(holiday(page).locator('time')).toHaveCount(0);
  await holiday(page).getByRole('button', { name: 'Редактировать кошелёк', exact: true }).click();
  await page.getByLabel('Цель накопления', { exact: true }).uncheck();
  await saveWallet(page);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalProgress')).toHaveCount(0);
  const cleared = await exportData(page);
  expect(cleared.virtualWallets.find((wallet: { id: string }) => wallet.id === 'holiday').goal).toBeUndefined();
  expect(cleared.operations).toHaveLength(2);
  expect(cleared.walletTransfers).toHaveLength(3);
});

test('creates a new savings wallet without creating a bank operation or moving money', async ({ page }) => {
  await seed(page);
  await page.goto('/wallets/create', { waitUntil: 'networkidle' });
  await page.locator('[name=wallet-name]').fill('Автомобиль');
  await page.getByLabel('Цель накопления', { exact: true }).check();
  await page.getByTestId('WalletGoalAmount').fill('250000');
  await page.screenshot({ path: 'output/wallet-savings-goals/03-no-date-editor-390.png', fullPage: true });
  await expect(page.getByTestId('WalletGoalCurrencyButton')).toContainText('RSD');
  await saveWallet(page);
  const card = page.getByTestId('WalletCard').filter({ hasText: 'Автомобиль' });
  await expect(card.getByTestId('WalletGoalPercent')).toHaveText('0%');
  await expect(card.getByTestId('WalletGoalSaved')).toContainText('0');
  await expect(card.locator('time')).toHaveCount(0);
  await page.screenshot({ path: 'output/wallet-savings-goals/04-no-date-card-390.png', fullPage: true });
  const saved = await exportData(page);
  expect(saved.virtualWallets.find((wallet: { name: string }) => wallet.name === 'Автомобиль').goal).toEqual({
    amount: 250000,
    currency: 'RSD',
  });
  expect(saved.operations).toHaveLength(2);
  expect(saved.walletTransfers).toHaveLength(3);
});

test('contributions reach the goal and spending from the same wallet reduces progress again', async ({ page }) => {
  await seed(page, true);
  await page.goto('/wallets/transfer?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await page.getByTestId('DestinationWalletSelect').getByRole('button').click();
  await page.getByTestId('DestinationWalletSelect.Portal').getByRole('button', { name: 'Отпуск', exact: true }).click();
  await page.locator('[name=wallet-amount]').fill('48000');
  await page.getByTestId('WalletTransferForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletTransferForm')).toHaveCount(0);
  await page.goto('/wallets?wallet=holiday', { waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('100%');
  await expect(holiday(page).getByTestId('WalletGoalRemaining')).toHaveText('Цель достигнута');
  await page.screenshot({ path: 'output/wallet-savings-goals/03-reached-390.png', fullPage: true });
  await page.goto('/transactions/create?type=OUT&accountId=eur&walletId=holiday', { waitUntil: 'networkidle' });
  await page.locator('[name=amount]').fill('100');
  await page.getByTestId('CategorySelect.Item').first().click();
  await page.getByTestId('CreateTransactionButton').click();
  await expect(page.getByTestId('TransactionForm')).toHaveCount(0);
  await page.goto('/wallets?wallet=holiday', { waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('90%');
  await expect(holiday(page).getByTestId('WalletGoalRemaining')).toContainText('100');
  const saved = await exportData(page);
  expect(saved.operations).toHaveLength(3);
  expect(saved.walletTransfers).toHaveLength(4);
});

test('shows missing rates instead of a false percentage and uses the saved rate when it is added', async ({ page }) => {
  await seed(page, true, false);
  await expect(holiday(page).getByTestId('WalletGoalMissingRates')).toContainText('RSD');
  await expect(holiday(page).getByRole('progressbar')).toHaveCount(0);
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveCount(0);
  await page.screenshot({ path: 'output/wallet-savings-goals/04-missing-rate-390.png', fullPage: true });
  await holiday(page).getByTestId('WalletGoalMissingRates').click();
  await page.getByRole('link', { name: 'Новый курс валют', exact: true }).click();
  await selectCurrency(page, 'EUR', page.locator('[data-field=cur1]'));
  await selectCurrency(page, 'RSD', page.locator('[data-field=cur2]'));
  await page.locator('[name=rate]').fill('120');
  await page.locator('form').getByRole('button', { name: 'Сохранить', exact: true, includeHidden: true }).click();
  await expect(page.getByText('EUR / RSD', { exact: true })).toBeVisible();
  await page.getByTestId('MenuItem').filter({ hasText: 'Кошельки' }).click();
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('60%');
});

test('hides target amounts and progress with local and global balance privacy settings', async ({ page }) => {
  await seed(page, true);
  await holiday(page).getByRole('button', { name: 'Скрыть сумму', exact: true }).click();
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveCount(0);
  await expect(holiday(page).getByRole('progressbar')).toHaveCount(0);
  await expect(holiday(page).getByTestId('WalletGoalSaved')).toHaveCount(0);
  await expect(holiday(page).getByTestId('WalletGoalProgress')).toContainText('******');
  await page.screenshot({ path: 'output/wallet-savings-goals/05-private-390.png', fullPage: true });
  await holiday(page).getByRole('button', { name: 'Показать сумму', exact: true }).click();
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveText('60%');
  await page.getByTestId('MenuItem').filter({ hasText: 'Настройки' }).click();
  await page.getByRole('button', { name: 'Скрывать суммы', exact: true }).click();
  await page.getByTestId('MenuItem').filter({ hasText: 'Кошельки' }).click();
  await expect(holiday(page).getByTestId('WalletGoalPercent')).toHaveCount(0);
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalProgress')).toContainText('******');
  await expect(holiday(page).getByRole('progressbar')).toHaveCount(0);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletGoalSaved')).toHaveCount(0);
});

test('wallet cards keep account-card height with compact savings progress and recognizable owner and savings icons', async ({
  page,
}) => {
  await seed(page, true);
  await page.goto('/accounts', { waitUntil: 'networkidle' });
  const accountHeight = await page
    .getByTestId('AccountCard')
    .first()
    .evaluate((element) => element.closest('.account-card')!.getBoundingClientRect().height);
  await page.goto('/wallets?wallet=holiday', { waitUntil: 'networkidle' });
  const heights = await page
    .getByTestId('WalletCard')
    .or(page.getByTestId('UnallocatedCard'))
    .evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().height));
  for (const height of heights) expect(Math.abs(height - accountHeight)).toBeLessThan(1);
  const card = holiday(page);
  const layout = await card.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const goal = element.querySelector('[data-testId=WalletGoalProgress]')!.getBoundingClientRect();
    const footer = element.querySelector('.footer')!.getBoundingClientRect();
    const due = element.querySelector('time')!.getBoundingClientRect();
    const badge = element.querySelector('[data-testId=WalletSavingsBadge]')!;
    const badgeBounds = badge.getBoundingClientRect();
    const icon = badge.parentElement!.getBoundingClientRect();
    return {
      cardBottom: bounds.bottom,
      goalBottom: goal.bottom,
      goalRight: goal.right,
      dateRight: due.right,
      footerTop: footer.top,
      footerBottom: footer.bottom,
      badgeRight: badgeBounds.right,
      badgeBottom: badgeBounds.bottom,
      iconCenterX: icon.x + icon.width / 2,
      iconCenterY: icon.y + icon.height / 2,
    };
  });
  expect(layout.goalBottom).toBeLessThanOrEqual(layout.footerTop);
  expect(Math.abs(layout.goalRight - layout.dateRight)).toBeLessThan(1);
  await expect(card.locator('time')).toHaveText('до 1 июл. 2027');
  expect(layout.footerBottom).toBeLessThan(layout.cardBottom);
  expect(layout.badgeRight).toBeGreaterThan(layout.iconCenterX);
  expect(layout.badgeBottom).toBeGreaterThan(layout.iconCenterY);
  await expect(card.getByTestId('WalletGoalPercent')).toHaveText('60%');
  await expect(card.getByTestId('WalletOwner')).toHaveAttribute('data-kind', 'shared');
  await expect(card.getByTestId('WalletOwner').locator('svg.iconify--ion')).toHaveCount(1);
  await expect(
    page.getByTestId('WalletCard').filter({ hasText: 'Алексей' }).getByTestId('WalletOwner'),
  ).toHaveAttribute('data-kind', 'personal');
  await expect(
    page.getByTestId('WalletCard').filter({ hasText: 'Алексей' }).getByTestId('WalletSavingsBadge'),
  ).toHaveCount(0);
  await expect(page.getByTestId('UnallocatedCard').getByTestId('WalletSavingsBadge')).toHaveCount(0);
  await page.screenshot({
    path: 'output/wallet-card-height/01-savings-390.png',
    animations: 'disabled',
    fullPage: true,
  });
  await page.goto('/wallets?wallet=alex-wallet', { waitUntil: 'networkidle' });
  await page.screenshot({
    path: 'output/wallet-card-height/02-personal-390.png',
    animations: 'disabled',
    fullPage: true,
  });
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(holiday(page).getByTestId('WalletSavingsBadge')).toHaveCount(1);
  await expect(holiday(page).getByTestId('WalletOwner')).toHaveAttribute('data-kind', 'shared');
  await page.screenshot({
    path: 'output/wallet-card-height/03-settings-390.png',
    animations: 'disabled',
    fullPage: true,
  });
  await page.goto('/wallets/transfer?wallet=holiday', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('SourceWalletSelect').getByTestId('WalletSavingsBadge')).toHaveCount(1);
  await page.getByTestId('DestinationWalletSelect').getByRole('button').click();
  await expect(page.getByTestId('DestinationWalletSelect.Portal').getByTestId('WalletSavingsBadge')).toHaveCount(1);
  await page.screenshot({
    path: 'output/wallet-card-height/04-selector-390.png',
    animations: 'disabled',
    fullPage: true,
  });
});
