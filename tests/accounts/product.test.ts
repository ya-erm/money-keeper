import { expect, test } from '@tests/fixtures';
import { openPathAsync, selectCurrency } from '@tests/helpers';

test.use({ locale: 'ru-RU' });
test.setTimeout(60_000);

test('deposit dates, renewal and rate survive editing and hiding the balance', async ({ page }, testInfo) => {
  await openPathAsync(page, '/accounts?action=create');
  const form = page.getByTestId('AccountForm');
  const editor = page.getByTestId('AccountEditorPortal');
  const field = (name: string) => form.locator(`[name="${name}"]`);
  const save = form.locator('button[type="submit"]');
  const card = page.getByTestId('AccountCard');
  const options = card.getByRole('button', { name: 'Дополнительные опции' });
  const edit = async () => {
    await options.click();
    await page.locator('.modal').getByText('Редактировать', { exact: true }).click();
    await expect(form).toBeVisible();
  };
  const typeField = form.getByTestId('AccountTypeField');
  const picker = page.getByTestId('AccountTypePortal');
  const pick = async (label: string) => {
    await typeField.click();
    await picker.getByRole('button', { name: label, exact: true }).click();
    await expect(picker).toHaveCount(0);
    await expect(typeField).toHaveText(label);
  };
  await expect(typeField).toHaveText('Не указан');
  await expect(field('annualRate')).toHaveCount(0);
  const checkRow = async () => {
    const type = await typeField.boundingBox();
    const currency = await form.getByTestId('CurrencyField').boundingBox();
    if (!type || !currency) throw new Error('Missing account fields');
    expect(type.x + type.width).toBeLessThan(currency.x);
    expect(type.y).toBeCloseTo(currency.y, 0);
    expect(type.height).toBeCloseTo(currency.height, 0);
    expect(await form.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  };
  await checkRow();
  await page.screenshot({ path: testInfo.outputPath('account-empty-390.png'), animations: 'disabled' });
  await field('name').fill('Сбережения');
  await selectCurrency(page, 'RUB', form.getByTestId('CurrencyField'));
  await pick('Вклад');
  await typeField.click();
  const optionsList = picker.getByTestId('AccountTypeOption');
  await expect(optionsList).toHaveText([
    'Наличные',
    'Банковский счёт',
    'Кредитная карта',
    'Накопительный счёт',
    'Вклад',
    'Брокерский счёт',
    'Криптовалюта',
    'Другое',
    'Не указан',
  ]);
  const icons = optionsList.locator('.symbol svg');
  await expect(icons).toHaveCount(9);
  expect(await icons.evaluateAll((nodes) => new Set(nodes.map((node) => node.innerHTML)).size)).toBe(9);
  await expect(picker.getByRole('button', { name: 'Вклад', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(0, 0);
  await page.screenshot({ path: testInfo.outputPath('account-types-390.png'), animations: 'disabled' });
  await page.goBack();
  await expect(picker).toHaveCount(0);
  await expect(typeField).toHaveText('Вклад');
  await expect(field('name')).toHaveValue('Сбережения');
  await expect(typeField.locator('svg')).toHaveCount(2);
  await field('annualRate').fill('-1');
  expect(await field('annualRate').evaluate((node: HTMLInputElement) => node.checkValidity())).toBe(false);
  await field('annualRate').fill('12,5');
  await field('openedOn').fill('2024-01-31');
  await field('termMonths').fill('1');
  await expect(field('maturesOn')).toHaveValue('2024-02-29');
  await field('maturesOn').fill('2024-01-30');
  await expect(field('termMonths')).toHaveValue('');
  await save.click();
  await expect(form).toBeVisible();
  await expect(field('maturesOn')).toHaveAttribute('aria-invalid', 'true');
  await field('maturesOn').fill('2024-05-01');
  await expect(field('termMonths')).toHaveValue('');
  await field('openedOn').fill('2026-01-31');
  await field('termMonths').fill('12');
  await expect(field('maturesOn')).toHaveValue('2027-01-31');
  await form.getByLabel('Автопродление').check();
  await form.getByTestId('AccountIconButton').click();
  await page.getByTestId('AccountIconPicker').getByRole('button', { name: 'mdi:bank-outline', exact: true }).click();
  await expect(page.getByTestId('AccountIconPicker')).toHaveCount(0);
  await expect(editor.locator('main')).toHaveCSS('width', '390px');
  await expect(editor.locator('main')).toHaveCSS('height', '844px');
  expect(await form.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await form.evaluate((el) => el.parentElement?.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath('deposit-form-390.png'), animations: 'disabled' });
  await save.click();
  await expect(form).toHaveCount(0);
  const summary = card.getByTestId('AccountProduct');
  await expect(summary.locator('svg')).toHaveCount(1);
  await expect(summary).toContainText('Вклад');
  await expect(summary).toContainText('12,5% годовых');
  await expect(summary).toContainText('31.01.2026 – 31.01.2027');
  await expect(summary).toContainText('Автопродление');
  await page.screenshot({ path: testInfo.outputPath('deposit-card-390.png'), animations: 'disabled' });
  await options.click();
  await page.locator('.modal').getByText('Скрыть сумму', { exact: true }).click();
  await expect(summary).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await edit();
  await expect(field('annualRate')).toHaveValue('12,5');
  await expect(field('termMonths')).toHaveValue('12');
  await expect(form.getByLabel('Автопродление')).toBeChecked();
  await page.setViewportSize({ width: 1280, height: 910 });
  await expect(editor.locator('main')).toHaveCSS('max-width', '480px');
  await page.screenshot({ path: testInfo.outputPath('deposit-edit-1280.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await field('maturesOn').fill('2027-01-25');
  await save.click();
  await expect(summary).toContainText('25.01.2027');
  await edit();
  await expect(field('termMonths')).toHaveValue('');
  await expect(field('maturesOn')).toHaveValue('2027-01-25');
  await pick('Накопительный счёт');
  await expect(field('termMonths')).toHaveCount(0);
  await checkRow();
  await page.setViewportSize({ width: 320, height: 680 });
  await checkRow();
  await page.setViewportSize({ width: 390, height: 844 });
  await field('annualRate').fill('0');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveClass(/dark-mode/);
  await field('annualRate').blur();
  await page.screenshot({ path: testInfo.outputPath('savings-edit-390.png'), animations: 'disabled' });
  await save.click();
  await expect(summary).toHaveText('Накопительный счёт · 0% годовых');
  await openPathAsync(page, '/accounts/list');
  await expect(page.getByTestId('AccountProduct').locator('svg')).toHaveCount(1);
  await expect(page.getByTestId('AccountProduct')).toHaveText('Накопительный счёт · 0% годовых');
  await openPathAsync(page, '/accounts');
  await edit();
  await pick('Вклад');
  await expect(field('openedOn')).toHaveValue('');
  await expect(form.getByLabel('Автопродление')).not.toBeChecked();
  await pick('Не указан');
  await save.click();
  await expect(form).toHaveCount(0);
  await expect(summary).toHaveCount(0);
});
