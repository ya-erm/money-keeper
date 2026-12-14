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
  await expect(rsd).toContainText('🇷🇸');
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
