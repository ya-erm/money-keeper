import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync, selectCurrency } from '@tests/helpers';

test.use({ locale: 'ru-RU', colorScheme: 'dark' });

function purchases(currency: string) {
  return JSON.stringify({
    accounts: [{ id: 'card', name: 'Сербия', currency }],
    categories: [{ id: 'food', name: 'Продукты', type: 'OUT', icon: 'mdi:shopping-outline' }],
    operations: [650, 190, 1000].map((amount, index) => ({
      id: `purchase-${index}`,
      accountId: 'card',
      categoryId: 'food',
      amount,
      date: `2024-02-0${index + 1}T09:00:00.000Z`,
      comment: index === 0 ? null : 'Магазин',
    })),
  });
}

test('explains missing rates and recalculates existing purchases after correcting the account currency', async ({
  page,
}, info) => {
  await importMockDataAsync(page, purchases('Динары'));
  await openPathAsync(page, '/settings');
  await page.getByRole('button', { name: /Основная валюта/ }).click();
  const form = page.getByTestId('MainCurrencyForm');
  await selectCurrency(page, 'RSD', form.getByTestId('CurrencyField'));
  await form.getByRole('button', { name: 'Сохранить' }).click();
  await expect(form).toBeHidden();

  await openPathAsync(page, '/analytics');
  const card = page.getByRole('link', { name: 'По категориям' });
  await expect(card).toContainText('Продукты');
  await expect(card).not.toContainText('0 RSD');
  await page.screenshot({ path: info.outputPath('overview-390.png'), animations: 'disabled' });
  const warning = page.getByRole('button', { name: /Динары → RSD/ });
  await expect(warning).toBeVisible();
  await card.click();
  await page
    .locator('li[data-id=food]')
    .getByRole('button', { name: /^Продукты/ })
    .click();
  await expect(page.getByText('Динары', { exact: true })).toHaveCount(3);
  await expect(warning).toBeVisible();
  await expect(page.getByTestId('RingChart').locator('strong')).toHaveText('—');
  await expect(page.getByRole('region', { name: 'По комментариям' })).not.toContainText('0 RSD');
  await page.screenshot({ path: info.outputPath('missing-rate-390.png'), animations: 'disabled' });

  const collapse = page.getByRole('button', { name: 'Свернуть предупреждение о курсах валют' });
  const expand = page.getByRole('button', { name: 'Развернуть предупреждение о курсах валют' });
  const notice = page.locator('.notice');
  const row = page.locator('li[data-id=food]');
  const rowTop = () => row.evaluate((el) => el.getBoundingClientRect().top);
  const start = await rowTop();
  const height = await notice.evaluate((el) => el.getBoundingClientRect().height);
  await collapse.click();
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  await expect(warning).toHaveCount(0);
  await expect(notice).toHaveCSS('height', '0px');
  const circle = await expand.boundingBox();
  const chart = await page.getByTestId('RingChart').boundingBox();
  if (!circle || !chart) throw new Error('Missing rate button or chart');
  expect(circle.width).toBe(44);
  expect(circle.height).toBe(44);
  expect(circle.x + circle.width).toBeLessThan(chart.x);
  expect(circle.y + circle.height).toBeLessThanOrEqual(chart.y + chart.height);
  expect(await rowTop()).toBeCloseTo(start - height, 0);
  await page.screenshot({ path: info.outputPath('collapsed-rate-390.png'), animations: 'disabled' });
  await expand.click();
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  await expect(warning).toBeVisible();
  await expect.poll(rowTop).toBeCloseTo(start, 0);
  await expect(row.locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'true');

  await openPathAsync(page, '/accounts');
  await page.getByTestId('AccountCard').getByRole('button', { name: 'Дополнительные опции' }).click();
  await page.locator('.modal').getByText('Редактировать', { exact: true }).click();
  await expect(page.getByTestId('AccountForm').getByTestId('CurrencyField')).toHaveText('Динары');
  await page.screenshot({ path: info.outputPath('account-before-390.png'), animations: 'disabled' });
  await selectCurrency(page, 'RSD', page.getByTestId('AccountForm').getByTestId('CurrencyField'));
  await page.screenshot({ path: info.outputPath('account-after-390.png'), animations: 'disabled' });
  await page.getByTestId('AccountEditorPortal').getByRole('button', { name: 'Готово' }).click();
  await expect(page.getByTestId('AccountForm')).toBeHidden();
  await openPathAsync(page, '/analytics');
  await expect(warning).toHaveCount(0);
  await expect(card).toContainText(/-1\s840\sRSD\s*100%/);
  await card.click();
  await page
    .locator('li[data-id=food]')
    .getByRole('button', { name: /^Продукты/ })
    .click();
  await expect(page.getByRole('region', { name: 'По комментариям' })).toContainText(/-1\s190\sRSD\s*65%/);
  await page.screenshot({ path: info.outputPath('corrected-390.png'), animations: 'disabled' });
});

test('moves the warning to the overview header and restores it after scrolling', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await importMockDataAsync(page, purchases('Динары'));
  await openPathAsync(page, '/analytics');
  const header = page.locator('.navigation-bar');
  const expand = header.getByRole('button', { name: /Развернуть предупреждение/ });
  const collapse = page.getByRole('button', { name: /Свернуть предупреждение/ });
  const rate = page.getByRole('button', { name: /Динары → USD/ });
  const card = page.getByRole('link', { name: 'По категориям' });
  await expect(expand).toBeHidden();
  await collapse.click();
  await expect(expand).toBeFocused();
  await expect(rate).toHaveCount(0);
  await expect(page.locator('.notice')).toHaveCSS('height', '0px');
  const bar = await header.boundingBox();
  await expect(page.locator('.notice')).toHaveCSS('margin-bottom', '0px');
  const icon = await expand.boundingBox();
  if (!bar || !icon) throw new Error('Missing analytics header or button');
  expect(icon.x).toBeLessThan(40);
  expect(icon.y + icon.height).toBeLessThanOrEqual(bar.y + bar.height);
  await page.screenshot({ path: info.outputPath('rates-in-header-390.png'), animations: 'disabled' });
  const scrollArea = page.locator('.analytics-scroll');
  await scrollArea.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  expect(await scrollArea.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expand.click();
  await expect(collapse).toBeFocused();
  await expect(scrollArea).toHaveJSProperty('scrollTop', 0);
  await expect(rate).toBeInViewport();
  await expect(expand).toBeHidden();
  await rate.click();
  await page.locator('.modal [name=rate]').fill('1');
  await page.locator('.modal').getByText('Сохранить', { exact: true }).click();
  await expect(card).toContainText(/1\s840\sUSD/);
  await expect(expand).toBeHidden();
  await expect(collapse).toHaveCount(0);
});

test('recalculates the open report when the online rate arrives', async ({ page }) => {
  const ready = Promise.withResolvers<void>();
  let requests = 0;
  await page.route('https://open.er-api.com/v6/latest/USD', async (route) => {
    requests++;
    await ready.promise;
    await route.fulfill({ json: { rates: { USD: 1, EUR: 0.5 } } });
  });
  await importMockDataAsync(page, purchases('EUR'));
  await page.goto('/analytics/categories', { waitUntil: 'domcontentloaded' });
  const category = page.locator('li[data-id=food]').getByRole('button', { name: /^Продукты/ });
  await category.click();
  await expect(page.getByText('Загрузка...')).toBeVisible();
  ready.resolve();
  await expect(category).toContainText(/-3\s680\sUSD\s*100%/);
  await expect(page.getByRole('region', { name: 'По комментариям' })).toContainText(/-2\s380\sUSD/);
  await expect(page.getByText(/Операции без курса/)).toHaveCount(0);
  expect(requests).toBe(1);
});

test('accepts a manual rate offline without losing the selected category', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('https://open.er-api.com/v6/latest/USD', (route) => route.abort());
  await importMockDataAsync(page, purchases('EUR'));
  await openPathAsync(page, '/analytics/categories/chart');
  const category = page.locator('li[data-id=food]').getByRole('button', { name: /^Продукты/ });
  await category.click();
  const toggle = page.getByRole('button', { name: /предупреждение о курсах валют/ });
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  expect(await page.locator('.notice').evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);
  await toggle.press('Space');
  await page.getByRole('button', { name: /EUR → USD/ }).click();
  const modal = page.locator('.modal');
  await expect(modal.getByTestId('CurrencyField')).toHaveText(['EUR', 'USD']);
  const input = modal.locator('[name=rate]');
  await input.fill('0');
  const save = modal.getByText('Сохранить', { exact: true });
  await expect(save).toBeDisabled();
  await input.fill('1.25');
  await save.click();
  await expect(toggle).toHaveCount(0);
  await expect(category).toContainText(/-2\s300\sUSD\s*100%/);
  await expect(page.getByRole('region', { name: 'По комментариям' })).toContainText(/-812\.50\sUSD/);
  await openPathAsync(page, '/analytics');
  await expect(page.getByRole('link', { name: 'По категориям' })).toContainText(/-2\s300\sUSD/);
  await expect(page.getByRole('link', { name: 'Список счетов' })).toContainText(/-2\s300\sUSD/);
  await expect(page.getByText(/Операции без курса/)).toHaveCount(0);
});
