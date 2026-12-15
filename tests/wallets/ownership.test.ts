import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';

test.use({ locale: 'ru-RU' });
test.setTimeout(90000);

const data = {
  walletsEnabled: true,
  accounts: [{ id: 'eur', name: 'Карта', currency: 'EUR' }],
  virtualWallets: [
    { id: 'budget', name: 'На каждый день', color: '#b84082' },
    { id: 'holiday', name: 'Отпуск', icon: 'mdi:airplane', color: '#208060' },
    { id: 'past', name: 'Архив', archived: true },
  ],
  walletTransfers: [
    {
      id: 'start',
      toWalletId: 'budget',
      currency: 'EUR',
      amount: 125,
      date: '2024-01-02',
      unallocatedAccountId: 'eur',
    },
  ],
};

test('hides wallet ownership until the first participant is added, then shows shared and personal labels', async ({
  page,
}, testInfo) => {
  await importMockDataAsync(page, JSON.stringify(data));
  const owner = page.getByTestId('WalletOwner');
  const ownerField = page.locator('[name=wallet-owner]');
  const screenshot = (name: string) =>
    page.screenshot({ path: testInfo.outputPath(name + '-390.png'), animations: 'disabled' });

  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('ActiveWallets').getByTestId('WalletCard')).toHaveCount(2);
  await expect(page.getByTestId('UnallocatedCard')).toContainText('Деньги вне кошельков');
  await expect(owner).toHaveCount(0);
  await screenshot('solo-settings');
  await page.getByTestId('ArchivedWallets').locator('summary').click();
  await expect(page.getByTestId('ArchivedWallets').getByTestId('WalletCard')).toBeVisible();
  await expect(owner).toHaveCount(0);
  await page.getByRole('link', { name: 'Создать кошелёк', exact: true }).click();
  await expect(page.getByTestId('WalletForm')).toBeVisible();
  await expect(ownerField).toHaveCount(0);
  await expect(page.getByTestId('WalletForm')).not.toContainText('Чей кошелёк');
  await page.goto('/wallets/edit?id=budget', { waitUntil: 'networkidle' });
  await expect(page.locator('[name=wallet-name]')).toHaveValue('На каждый день');
  await expect(ownerField).toHaveCount(0);
  await screenshot('solo-editor');

  await page.goto('/wallets/list', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletSortList').getByTestId('WalletListItem')).toHaveCount(2);
  await expect(owner).toHaveCount(0);
  await page.getByPlaceholder('Поиск', { exact: true }).fill('Общий');
  await expect(page.getByTestId('WalletListItem')).toHaveCount(0);
  await page.goto('/wallets?wallet=budget', { waitUntil: 'networkidle' });
  const budget = page.getByTestId('WalletCard').filter({ hasText: 'На каждый день' });
  await expect(budget).toContainText('125 EUR');
  await expect(owner).toHaveCount(0);
  await screenshot('solo-card');
  await budget.getByRole('link', { name: 'Перераспределить' }).click();
  await expect(page.getByTestId('SourceWalletSelect')).toContainText('На каждый день');
  await expect(owner).toHaveCount(0);
  await page.getByTestId('DestinationWalletSelect').getByRole('button').click();
  await expect(page.getByTestId('DestinationWalletSelect.Portal').getByTestId('WalletListItem')).toHaveCount(3);
  await expect(owner).toHaveCount(0);
  await screenshot('solo-selector');

  await page.goto('/settings/participants/create', { waitUntil: 'networkidle' });
  await page.locator('[name=participant-name]').fill('Мария');
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('ParticipantRow')).toHaveCount(1);
  await page.goto('/wallets/edit?id=budget', { waitUntil: 'networkidle' });
  await expect(ownerField.locator('option:checked')).toHaveText('Общий');
  await ownerField.selectOption({ label: 'Мария' });
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(budget.getByTestId('WalletOwner')).toHaveText('Мария');
  await page.goto('/settings/wallets', { waitUntil: 'networkidle' });
  await expect(budget.getByTestId('WalletOwner')).toHaveText('Мария');
  await expect(page.getByTestId('WalletCard').filter({ hasText: 'Отпуск' }).getByTestId('WalletOwner')).toHaveText(
    'Общий',
  );
  await screenshot('participant-settings');
});

test('editing a wallet without active participants preserves its previous ownership', async ({ page }) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      ...data,
      participants: [{ id: 'old', name: 'Алексей', archived: true }],
      virtualWallets: [{ ...data.virtualWallets[0], participantId: 'old' }],
    }),
  );
  await page.goto('/wallets/edit?id=budget', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('WalletForm')).toBeVisible();
  await expect(page.locator('[name=wallet-owner]')).toHaveCount(0);
  await page.locator('[name=wallet-name]').fill('Бюджет');
  await page.getByTestId('WalletForm').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByTestId('WalletCard')).toContainText('Бюджет');
  await expect(page.getByTestId('WalletOwner')).toHaveCount(0);
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  const saved = JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
  expect(saved.virtualWallets[0]).toMatchObject({ name: 'Бюджет', participantId: 'old' });
});
