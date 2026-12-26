import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync, selectCurrency } from '@tests/helpers';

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
  await expect(picker.locator('.search-icon svg')).toBeVisible();
  await search.fill('₿');
  await expect(picker.locator('[data-code=BTC]')).toHaveCount(0);
  const fiatTab = picker.getByRole('tab', { name: 'Currencies', exact: true });
  const cryptoTab = picker.getByRole('tab', { name: 'Cryptocurrencies', exact: true });
  await fiatTab.press('ArrowRight');
  await expect(cryptoTab).toBeFocused();
  await expect(cryptoTab).toHaveAttribute('aria-selected', 'true');
  await expect(picker.locator('[data-code=BTC]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('currency-search-390px.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(picker).not.toBeVisible();
  await expect(name).toHaveValue('Travel savings');
  await expect(form.locator('[name=currency]')).toHaveValue('');

  for (const code of ['RSD', 'EUR', 'GBP', 'JPY', 'CHF']) await selectCurrency(page, code, field);

  await field.click();
  await search.fill('xpay2');
  const header = picker.locator('header');
  await header.getByRole('button', { name: 'Add currency' }).click();
  await expect(picker.locator('[name=currency-code]')).toHaveValue('XPAY2');
  await header.getByRole('button', { name: 'Back' }).click();
  await expect(search).toHaveValue('xpay2');
  await header.getByRole('button', { name: 'Add currency' }).click();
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
    .toEqual(['XPAY2', 'CHF', 'JPY', 'GBP', 'EUR']);
  await expect(recent.first()).toContainText('Example token');
  await expect(recent.first()).toContainText('✦');
  await page.screenshot({ path: testInfo.outputPath('currency-recents-390px.png'), animations: 'disabled' });
});

test('shows a full-screen currency picker with circular flags in Russian', async ({ context, page }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await openPathAsync(page, '/accounts?action=create');
  const field = page.getByTestId('AccountForm').getByTestId('CurrencyField');
  const picker = page.getByTestId('CurrencyPicker');
  await expect(field.locator('.currency-icon svg')).toBeVisible();
  for (const code of ['RSD', 'EUR', 'RUB', 'USD', 'GBP']) await selectCurrency(page, code, field);
  await expect(field.getByTestId('CurrencyFlag').locator('svg')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('account-currency-icon-ru-390px.png'), animations: 'disabled' });
  await field.click();
  const header = picker.locator('header');
  await expect(header.getByRole('heading', { name: 'Валюта', exact: true })).toBeVisible();
  await expect(header.getByRole('button', { name: 'Назад', exact: true })).toBeVisible();
  await expect(header.getByRole('button', { name: 'Добавить валюту', exact: true })).toBeVisible();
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

test('adds a custom cryptocurrency and keeps it in the crypto tab', async ({ context, page }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await openPathAsync(page, '/accounts?action=create');
  const form = page.getByTestId('AccountForm');
  const field = form.getByTestId('CurrencyField');
  const picker = page.getByTestId('CurrencyPicker');
  const fiat = picker.getByRole('tab', { name: 'Валюты', exact: true });
  const crypto = picker.getByRole('tab', { name: 'Криптовалюты', exact: true });
  await field.click();
  await crypto.click();
  await expect(picker.locator('[data-code=BTC]')).toBeVisible();
  await expect(picker.locator('[data-code=EUR]')).toHaveCount(0);
  await expect(picker.getByTestId('CryptoCurrencyIcon').locator('svg')).toHaveCount(13);
  const search = picker.locator('[name=currency-search]');
  const searchBox = await search.boundingBox();
  const listBox = await picker.getByRole('tabpanel').boundingBox();
  if (!searchBox || !listBox) throw new Error('The cryptocurrency list or search field is hidden');
  expect(listBox.y - searchBox.y - searchBox.height).toBeLessThan(16);
  await page.screenshot({ path: testInfo.outputPath('currency-crypto-ru-390px.png'), animations: 'disabled' });

  await search.fill('Nano');
  const nano = picker.locator('[data-code=XNO]');
  await expect(nano).toContainText('Nano');
  await expect(nano.getByTestId('CryptoCurrencyIcon').locator('svg')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('nano-390.png'), animations: 'disabled' });
  await search.fill('TOK42');
  await picker.getByRole('button', { name: 'Добавить криптовалюту' }).click();
  await picker.locator('[name=currency-name]').fill('Тестовый токен');
  await picker.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(field).toHaveText('TOK42');
  await expect(field.locator('.currency-icon svg')).toBeVisible();
  await field.click();
  await expect(crypto).toHaveAttribute('aria-selected', 'true');
  await expect(picker.getByTestId('RecentCurrencies').locator('[data-code=TOK42]')).toBeVisible();
  await fiat.click();
  await expect(picker.locator('[data-code=TOK42]')).toHaveCount(0);
  await expect(picker.locator('[data-code=EUR]')).toBeAttached();
});

test('shows currency icons in group headings and on both sides of exchange rate cards', async ({
  context,
  page,
}, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await importMockDataAsync(
    page,
    JSON.stringify({
      currencyRates: [
        { id: 'usd-eur', cur1: 'USD', cur2: 'EUR', rate: 0.9299 },
        { id: 'usd-rsd', cur1: 'USD', cur2: 'RSD', rate: 108.5 },
        { id: 'btc-usd', cur1: 'BTC', cur2: 'USD', rate: 90000 },
      ],
    }),
  );
  await openPathAsync(page, '/settings/currency-rates');
  const usd = page.getByRole('heading', { name: 'USD' });
  await expect(usd.getByTestId('CurrencyFlag').locator('svg')).toBeVisible();
  const fiat = page.getByRole('button', { name: /USD \/ EUR/ });
  await expect(fiat.getByTestId('CurrencyFlag').locator('svg')).toHaveCount(2);
  const crypto = page.getByRole('button', { name: /BTC \/ USD/ });
  await expect(crypto.getByTestId('CryptoCurrencyIcon').locator('svg')).toBeVisible();
  await expect(crypto.getByTestId('CurrencyFlag').locator('svg')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('rate-cards-390.png'), animations: 'disabled' });
  await fiat.getByTestId('CurrencyFlag').first().click();
  await expect(page.getByTestId('CurrencyField')).toHaveText(['USD', 'EUR']);
});

test('shows exchange icons for empty exchange rate fields', async ({ context, page }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await openPathAsync(page, '/settings/currency-rates?action=create');
  const fields = page.getByTestId('CurrencyField');
  const first = fields.and(page.locator('[data-field="cur1"]'));
  const second = fields.and(page.locator('[data-field="cur2"]'));
  for (const field of [first, second]) {
    const placeholder = field.locator('.currency-icon.placeholder');
    await expect(placeholder.locator('svg.iconify--ic')).toBeVisible();
    await expect(placeholder).toHaveCSS('width', '24px');
    await expect(placeholder).toHaveCSS('background-color', 'rgb(216, 216, 216)');
    await expect(placeholder).toHaveCSS('border-radius', '50%');
  }

  await selectCurrency(page, 'EUR', first);
  const flag = first.getByTestId('CurrencyFlag').locator('svg');
  await expect(flag).toBeVisible();
  await expect(flag).toHaveCSS('width', '24px');
  await expect(second.locator('.currency-icon.placeholder')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('exchange-rate-icons-ru-390px.png'), animations: 'disabled' });
});

test('search results include regional currencies without metals or accounting units', async ({
  context,
  page,
}, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await page.addInitScript(() => localStorage.setItem('mk_recent_currencies', JSON.stringify(['XAU', 'UYI', 'XOF'])));
  await openPathAsync(page, '/accounts?action=create');
  await page.getByTestId('AccountForm').getByTestId('CurrencyField').click();
  const picker = page.getByTestId('CurrencyPicker');
  const recent = picker.getByTestId('RecentCurrencies');
  await expect(recent.locator('[data-code=XOF]')).toBeVisible();
  await expect(recent.getByTestId('CurrencyOption')).toHaveCount(1);
  const search = picker.locator('[name=currency-search]');
  await search.fill('X');
  const results = picker.getByTestId('CurrencyOption');
  const codes = await results.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-code')));
  expect(codes).toEqual(expect.arrayContaining(['UGX', 'XAF', 'XCD', 'XCG', 'XOF', 'XPF']));
  for (const code of ['XAU', 'XDR', 'UYI']) expect(codes).not.toContain(code);
  await expect(picker.locator('[data-code=XCG]')).toContainText('Карибский гульден');
  await expect(picker.locator('[data-code=UGX]').getByTestId('CurrencyFlag').locator('svg')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('currency-search-x-ru-390px.png'), animations: 'disabled' });

  await search.fill('XAU');
  await expect(results).toHaveCount(0);
  await picker.getByRole('button', { name: 'Добавить валюту' }).click();
  await picker.locator('[name=currency-name]').fill('Золото');
  await expect(picker.getByRole('status')).toHaveText('Этот код ISO не относится к обычной валюте');
  await expect(picker.getByRole('button', { name: 'Добавить', exact: true })).toBeDisabled();
});

test('avoids focus outlines on the picker heading and main currency modal', async ({ context, page }, testInfo) => {
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: testInfo.project.use.baseURL }]);
  await openPathAsync(page, '/settings');
  const settingsButton = page.getByRole('button', { name: /Основная валюта/ });
  await settingsButton.click();
  const modal = page.getByRole('dialog', { name: 'Основная валюта', exact: true });
  const field = modal.getByTestId('CurrencyField');
  await selectCurrency(page, 'USD', field);
  await modal.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(modal).not.toBeVisible();
  await settingsButton.click();

  await field.press('Enter');
  const picker = page.getByTestId('CurrencyPicker');
  const heading = picker.getByRole('heading', { name: 'Валюта', exact: true });
  const back = picker.getByRole('button', { name: 'Назад', exact: true });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS('outline-style', 'none');
  await page.screenshot({ path: testInfo.outputPath('main-currency-picker-ru-390px.png'), animations: 'disabled' });

  await heading.press('Shift+Tab');
  await expect(back).toBeFocused();
  await expect(back).toHaveCSS('outline-style', 'solid');
  await back.press('Enter');
  await expect(picker).not.toBeVisible();
  await expect(field).toHaveText('USD');
  await modal.focus();
  await expect(modal).toHaveCSS('outline-style', 'none');
  await page.screenshot({ path: testInfo.outputPath('main-currency-return-ru-390px.png'), animations: 'disabled' });
});
