import { expect, test } from '@tests/fixtures';
import { openPathAsync, selectCurrency } from '@tests/helpers';

test('finds currencies by name and symbol, preserves the form, and remembers five choices', async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  await openPathAsync(page, '/accounts?action=create');
  const form = page.getByTestId('AccountForm');
  const name = form.locator('[name=name]');
  const field = form.getByTestId('CurrencyField');
  const picker = page.getByTestId('CurrencyPicker');
  const search = picker.locator('[name=currency-search]');
  await name.fill('Travel savings');
  await field.click();
  await search.fill('Serbian dinar');
  const rsd = picker.locator('[data-code=RSD]');
  await expect(rsd).toContainText('Serbian Dinar');
  await expect(rsd.getByTestId('CurrencyFlag').locator('svg')).toBeVisible();
  await search.fill('₿');
  await expect(picker.locator('[data-code=BTC]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('currency-search-390px.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(picker).not.toBeVisible();
  await expect(name).toHaveValue('Travel savings');
  await expect(form.locator('[name=currency]')).toHaveValue('');

  for (const code of ['RSD', 'EUR', 'GBP', 'JPY', 'USDT']) await selectCurrency(page, code, field);

  await field.click();
  await search.fill('xpay2');
  await picker.getByRole('button', { name: 'Add currency' }).click();
  await expect(picker.locator('[name=currency-code]')).toHaveValue('XPAY2');
  await picker.locator('[name=currency-name]').fill('Example token');
  await picker.locator('[name=currency-symbol]').fill('✦');
  await page.screenshot({ path: testInfo.outputPath('currency-custom-390px.png'), animations: 'disabled' });
  await picker.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(picker).not.toBeVisible();
  await expect(name).toHaveValue('Travel savings');
  await expect(form.locator('[name=currency]')).toHaveValue('XPAY2');
  await form.locator('button[type=submit]').click();
  await expect(form).not.toBeVisible();

  await openPathAsync(page, '/accounts?action=create');
  await field.click();
  const recent = picker.getByTestId('RecentCurrencies').getByTestId('CurrencyOption');
  await expect
    .poll(() => recent.evaluateAll((items) => items.map((item) => item.getAttribute('data-code'))))
    .toEqual(['XPAY2', 'USDT', 'JPY', 'GBP', 'EUR']);
  await expect(recent.first()).toContainText('Example token');
  await expect(recent.first()).toContainText('✦');
  await page.screenshot({ path: testInfo.outputPath('currency-recents-390px.png'), animations: 'disabled' });
});

test('shows a full-screen currency picker with circular flags in Russian', async ({ context, page }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await openPathAsync(page, '/accounts?action=create');
  const field = page.getByTestId('AccountForm').getByTestId('CurrencyField');
  const picker = page.getByTestId('CurrencyPicker');
  for (const code of ['RSD', 'EUR', 'RUB', 'USD', 'GBP']) await selectCurrency(page, code, field);
  await field.click();
  await expect(picker.getByRole('heading', { name: 'Валюта', exact: true })).toBeVisible();
  await expect(picker.getByRole('button', { name: 'Добавить валюту' })).toBeVisible();
  expect(await picker.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  await page.mouse.click(5, 5);
  await expect(picker).toBeVisible();
  const option = picker.getByTestId('RecentCurrencies').locator('[data-code=RSD]');
  const name = option.getByText('Сербский динар', { exact: true });
  await expect(name).toBeVisible();
  await expect(name).toHaveCSS('font-weight', '400');
  const flag = option.getByTestId('CurrencyFlag').locator('svg');
  await expect(flag).toBeVisible();
  const [emblemBox, flagBox] = await Promise.all([option.locator('.emblem').boundingBox(), flag.boundingBox()]);
  if (!emblemBox || !flagBox) throw new Error('The circular flag is not displayed');
  expect(flagBox.width).toBeCloseTo(emblemBox.width, 0);
  expect(flagBox.height).toBeCloseTo(emblemBox.height, 0);
  await page.screenshot({ path: testInfo.outputPath('currency-picker-ru-390px.png'), animations: 'disabled' });

  await picker.locator('[name=currency-search]').focus();
  await page.evaluate(() => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error('Visual viewport is unavailable');
    Object.defineProperty(viewport, 'height', { value: 465 });
    viewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(() => picker.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 465 });
  await expect(picker.getByRole('button', { name: 'Добавить валюту' })).toBeInViewport();
  expect(await picker.evaluate((element) => getComputedStyle(element, '::backdrop').backgroundColor)).toBe(
    'rgb(255, 255, 255)',
  );
  await page.screenshot({ path: testInfo.outputPath('currency-picker-keyboard-390px.png'), animations: 'disabled' });
});

test('keeps the account form and currency picker readable in dark mode', async ({ context, page }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await openPathAsync(page, '/accounts?action=create');
  const form = page.getByTestId('AccountForm');
  const field = form.getByTestId('CurrencyField');
  const white = 'rgb(255, 255, 255)';
  await expect(page.getByText('Новый счёт', { exact: true })).toHaveCSS('color', white);
  for (const label of ['Валюта', 'Цвет', 'Теги', 'Показывать кнопку сканирования QR-кода']) {
    await expect(form.getByText(label, { exact: true })).toHaveCSS('color', white);
  }
  await expect(form.locator('input[name=color]')).toHaveCSS('color', white);
  await expect(form.locator('input[name=name]')).toHaveCSS('color', white);
  await page.screenshot({ path: testInfo.outputPath('account-dark-ru-390px.png'), animations: 'disabled' });

  await field.click();
  const picker = page.getByTestId('CurrencyPicker');
  await expect(picker).toHaveCSS('background-color', 'rgb(18, 18, 18)');
  expect(await picker.evaluate((element) => getComputedStyle(element, '::backdrop').backgroundColor)).toBe(
    'rgb(18, 18, 18)',
  );
  await expect(picker.getByRole('heading', { name: 'Валюта', exact: true })).toHaveCSS('color', white);
  await expect(picker.locator('[data-code=EUR]').getByText('Евро', { exact: true })).toHaveCSS('color', white);
  await expect(picker.locator('[data-code=USD]')).toBeAttached();
  await page.screenshot({ path: testInfo.outputPath('currency-picker-dark-ru-390px.png'), animations: 'disabled' });

  await picker.locator('[name=currency-search]').fill('BGN');
  await expect(picker.getByTestId('CurrencyOption')).toHaveCount(0);
  await picker.getByRole('button', { name: 'Добавить валюту' }).click();
  await expect(picker.getByRole('status')).toHaveText('Эта валюта выведена из обращения');
  await expect(picker.getByRole('button', { name: 'Добавить', exact: true })).toBeDisabled();
});
