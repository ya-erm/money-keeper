import type { Page, Route } from '@playwright/test';
import { expect, test } from '@tests/fixtures';
import { seedGuest, selectCurrency } from '@tests/helpers';

test.use({ locale: 'ru-RU' });

type Row = { order: number; encryption: string; data: string };

async function openDevice(page: Page, currency: string, rows: Row[], upload: (route: Route) => Promise<void>) {
  await page.route('**/api/v2/journal/get-updates', async (route) => {
    const { start } = route.request().postDataJSON();
    await route.fulfill({ json: { journal: rows.filter((row) => row.order > start) } });
  });
  await page.route('**/api/v2/journal', upload);
  await seedGuest(page, '{}');
  await page.evaluate(async (currency) => {
    const modulePath = '/src/lib/data/useDB.ts';
    const { useDB } = await import(modulePath);
    const db = await useDB();
    const owner = 'currency-sync';
    const tx = db.transaction(['members', 'globalSettings', 'memberSettings'], 'readwrite');
    tx.objectStore('members').put({ uuid: owner, login: owner, publicKey: '', privateKey: '' });
    tx.objectStore('globalSettings').put({ id: 'global', selectedMember: owner });
    tx.objectStore('memberSettings').put({ owner, syncNumber: 0, encryption: 'none', currency });
    await tx.done;
    db.close();
  }, currency);
  await page.goto('/settings', { waitUntil: 'networkidle' });
  return page.getByRole('button', { name: /Основная валюта/ });
}

test('two devices migrate the main currency once, change it and clear it', async ({ page, browser }, info) => {
  const rows: Row[] = [{ order: 1, encryption: 'none', data: JSON.stringify({ snapshot: {} }) }];
  async function upload(route: Route) {
    rows.push(...route.request().postDataJSON().items);
    await route.fulfill({ json: { syncNumber: rows.at(-1)?.order } });
  }
  const source = await openDevice(page, 'RSD', rows, upload);
  await expect(source).toContainText('RSD');
  await expect.poll(() => rows.length).toBe(2);
  expect(JSON.parse(rows[1].data)).toEqual({ currency: 'RSD' });
  const other = await browser.newPage({ locale: 'ru-RU', viewport: { width: 390, height: 844 } });
  try {
    const target = await openDevice(other, 'EUR', rows, upload);
    await expect(target).toContainText('RSD');
    expect(rows).toHaveLength(2);

    await target.click();
    const form = other.getByTestId('MainCurrencyForm');
    await selectCurrency(other, 'GBP', form.getByTestId('CurrencyField'));
    await form.getByRole('button', { name: 'Сохранить' }).click();
    await expect.poll(() => rows.length).toBe(3);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(source).toContainText('GBP');
    await page.screenshot({ path: info.outputPath('main-currency-390.png'), animations: 'disabled' });

    await source.click();
    const sourceForm = page.getByTestId('MainCurrencyForm');
    await sourceForm.getByTestId('CurrencyField').click();
    await page.getByTestId('CurrencyPicker').getByRole('button', { name: 'Очистить' }).click();
    await sourceForm.getByRole('button', { name: 'Сохранить' }).click();
    await expect.poll(() => rows.length).toBe(4);
    expect(JSON.parse(rows[3].data)).toEqual({ currency: null });
    await other.reload({ waitUntil: 'networkidle' });
    await expect(target).toHaveText('Основная валюта');
    expect(rows.map((row) => row.order)).toEqual([1, 2, 3, 4]);
  } finally {
    await other.close();
  }
});

test('a concurrent reset in a compacted journal wins over a legacy currency', async ({ page }) => {
  const rows: Row[] = [];
  let uploads = 0;
  const setting = await openDevice(page, 'EUR', rows, async (route) => {
    uploads++;
    rows.push({ order: 1, encryption: 'none', data: JSON.stringify({ snapshot: { currency: null } }) });
    await route.fulfill({ status: 409, json: { code: 'CONFLICT', message: 'Concurrent update' } });
  });
  await expect(setting).toHaveText('Основная валюта');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(setting).toHaveText('Основная валюта');
  expect(uploads).toBe(1);
});

test('an explicit offline change survives a reload and takes priority over a downloaded currency', async ({ page }) => {
  const rows: Row[] = [{ order: 1, encryption: 'none', data: JSON.stringify({ currency: 'EUR' }) }];
  let offline = true;
  const setting = await openDevice(page, 'USD', rows, async (route) => {
    if (offline) return route.abort('internetdisconnected');
    rows.push(...route.request().postDataJSON().items);
    await route.fulfill({ json: { syncNumber: rows.at(-1)?.order } });
  });
  await expect(setting).toContainText('EUR');
  const failed = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/api/v2/journal'));
  await setting.click();
  const form = page.getByTestId('MainCurrencyForm');
  await selectCurrency(page, 'RSD', form.getByTestId('CurrencyField'));
  await form.getByRole('button', { name: 'Сохранить' }).click();
  await failed;
  await expect(setting).toContainText('RSD');
  rows.push({ order: 2, encryption: 'none', data: JSON.stringify({ currency: 'GBP' }) });
  offline = false;
  await page.reload({ waitUntil: 'networkidle' });
  await expect(setting).toContainText('RSD');
  expect(rows.map((row) => row.order)).toEqual([1, 2, 3]);
  expect(JSON.parse(rows[2].data)).toEqual({ currency: 'RSD' });
});

test('guest currency stays on the device and does not migrate to a new member', async ({ page }) => {
  await page.goto('/settings', { waitUntil: 'networkidle' });
  const result = await page.evaluate(async () => {
    const modulePath = '/src/lib/data/index.ts';
    const { membersService, settingsService, mainService, journalService } = await import(modulePath);
    await membersService.updateCurrency('EUR');
    await mainService.initServices();
    const guestCurrency = membersService.selectedMemberSettings?.currency;
    const queued = journalService.queue.length;
    await membersService.save({ uuid: 'new', login: 'new', publicKey: '', privateKey: '' });
    await settingsService.updateSettings({ selectedMember: 'new' });
    await mainService.initServices();
    return { guestCurrency, queued, memberSettings: membersService.selectedMemberSettings };
  });
  expect(result).toEqual({ guestCurrency: 'EUR', queued: 0, memberSettings: null });
});
