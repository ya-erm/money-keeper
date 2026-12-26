import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync, selectCurrency } from '@tests/helpers';
import { mockData } from '@tests/mock';

test.beforeEach(async ({ context }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
});

test('picks an icon from the scrollable catalog without losing the account draft', async ({ page }, testInfo) => {
  await openPathAsync(page, '/accounts?action=create');
  const form = page.getByTestId('AccountForm');
  const iconButton = form.getByTestId('AccountIconButton');
  const picker = page.getByTestId('AccountIconPicker');
  const choices = picker.getByTestId('IconChoice');

  await form.locator('input[name="name"]').fill('Повседневный счёт');
  await selectCurrency(page, 'RSD', form.getByTestId('CurrencyField'));
  await form.getByLabel('Показывать кнопку сканирования QR-кода').check();
  await iconButton.click();

  await expect(picker).toBeVisible();
  await expect(choices).toHaveCount(130);
  await expect(choices.locator('svg')).toHaveCount(130);
  await expect(choices.first()).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('account-icons-recommended-390.png'), animations: 'disabled' });

  const lastChoice = choices.last();
  await expect(lastChoice).not.toBeInViewport();
  await lastChoice.scrollIntoViewIfNeeded();
  await expect(lastChoice).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('account-icons-scrolled-390.png'), animations: 'disabled' });

  const selectedPath = await lastChoice.locator('svg path').getAttribute('d');
  await lastChoice.click();
  await expect(picker).toHaveCount(0);
  await expect(form.locator('input[name="name"]')).toHaveValue('Повседневный счёт');
  await expect(form.locator('input[name="currency"]')).toHaveValue('RSD');
  await expect(form.getByLabel('Показывать кнопку сканирования QR-кода')).toBeChecked();
  await expect(iconButton.locator('svg path')).toHaveAttribute('d', selectedPath ?? '');
  await form.locator('button[type="submit"]').click();

  const card = page.getByTestId('AccountCard').filter({ hasText: 'Повседневный счёт' });
  await expect(card).toBeVisible();
  await expect(card.locator('svg path').first()).toHaveAttribute('d', selectedPath ?? '');
  await expect(page.getByTestId('AccountScanReceiptButton')).toBeVisible();
});

test('previews a custom name and remembers the chosen icon after editing an account', async ({ page }, testInfo) => {
  const account = {
    id: 'icon-account',
    name: 'Сбережения',
    currency: 'RSD',
    icon: 'mdi:bank-outline',
    color: '#e3b973',
  };
  const data = JSON.parse(mockData);
  await importMockDataAsync(page, JSON.stringify({ ...data, accounts: [account], operations: [] }));
  await openPathAsync(page, `/accounts?account-card=${account.id}`);

  const form = page.getByTestId('AccountForm');
  const iconButton = form.getByTestId('AccountIconButton');
  const picker = page.getByTestId('AccountIconPicker');
  const input = picker.locator('input[name="icon"]');
  const openEdit = async () => {
    await page
      .getByTestId('AccountCard')
      .filter({ hasText: account.name })
      .getByRole('button', { name: 'Дополнительные опции', exact: true })
      .click();
    await page.locator('.modal').getByText('Редактировать', { exact: true }).click();
  };

  await openEdit();
  await expect(form.locator('input[name="color"]')).toHaveValue(account.color);
  await expect(iconButton.locator('.circle')).toHaveCSS('background-color', 'rgb(227, 185, 115)');
  const [iconBox, nameBox, currencyBox] = await Promise.all([
    iconButton.boundingBox(),
    form.locator('input[name="name"]').boundingBox(),
    form.getByTestId('CurrencyField').boundingBox(),
  ]);
  if (!iconBox || !nameBox || !currencyBox) throw new Error('Account form fields are not visible');
  expect(iconBox.x + iconBox.width).toBeLessThan(nameBox.x);
  expect(iconBox.y + iconBox.height).toBeGreaterThan(nameBox.y);
  expect(currencyBox.y).toBeGreaterThan(nameBox.y + nameBox.height);
  await page.screenshot({ path: testInfo.outputPath('account-edit-layout-390.png'), animations: 'disabled' });

  await iconButton.click();
  await picker.getByText('Пользовательский', { exact: true }).click();
  await expect(input).toHaveValue(account.icon);
  const preview = picker.getByRole('img', { name: 'Предпросмотр значка', includeHidden: true }).locator('svg path');
  const originalPath = await preview.getAttribute('d');
  await input.fill('mdi:pencil');
  await expect(preview).not.toHaveAttribute('d', originalPath ?? '');
  const customPath = await preview.getAttribute('d');
  expect(customPath).toBeTruthy();
  await expect(picker.getByText('Введите полное название с набором', { exact: false })).toBeVisible();
  await expect(picker.locator('.icon-help a')).toHaveAttribute('href', 'https://icon-sets.iconify.design/');
  await input.blur();
  await page.screenshot({ path: testInfo.outputPath('account-icons-custom-390.png'), animations: 'disabled' });
  await picker.getByRole('button', { name: 'Продолжить', exact: true, includeHidden: true }).click();
  await expect(picker).toHaveCount(0);
  await expect(iconButton.locator('svg path')).toHaveAttribute('d', customPath ?? '');
  await form.locator('button[type="submit"]').click();
  await expect(form).toHaveCount(0);

  await page.reload({ waitUntil: 'networkidle' });
  await openEdit();
  await expect(form.locator('input[name="color"]')).toHaveValue(account.color);
  await iconButton.click();
  await expect(input).toHaveValue('mdi:pencil');
});

test('browser back and forward keep the account draft on the account list', async ({ page }) => {
  await openPathAsync(page, '/accounts/list?action=create');
  const form = page.getByTestId('AccountForm');
  await form.locator('input[name="name"]').fill('Черновик счёта');
  const iconButton = form.getByTestId('AccountIconButton');
  const previewPath = await iconButton.locator('svg path').getAttribute('d');
  const picker = page.getByTestId('AccountIconPicker');

  await iconButton.click();
  await expect(page).toHaveURL(/account-icon=1/);
  await picker.getByText('Пользовательский', { exact: true }).click();
  await picker.locator('input[name="icon"]').fill('mdi:pencil');

  await page.goBack();
  await expect(picker).toHaveCount(0);
  await expect(form.locator('input[name="name"]')).toHaveValue('Черновик счёта');
  await expect(iconButton.locator('svg path')).toHaveAttribute('d', previewPath ?? '');
  await page.goForward();
  await expect(picker.getByTestId('IconChoice').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await expect(form.locator('input[name="name"]')).toHaveValue('Черновик счёта');
});
