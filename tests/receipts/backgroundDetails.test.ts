import { readFileSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';
import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';
import { getTransactionFormLocators, selectAccountAsync } from '@tests/transactions/utils';

const sample = readFileSync(
  new URL('../../src/lib/receipts/fixtures/serbian-receipt.txt', import.meta.url),
  'utf8',
).trim();
const another = readFileSync(
  new URL('../../src/lib/receipts/fixtures/serbian-receipt-unescaped.txt', import.meta.url),
  'utf8',
).trim();
const details = {
  merchant: 'Receipt store',
  store: '',
  address: 'Street 1',
  city: 'Town',
  taxId: '',
  journal: 'Cheese',
  itemsAvailable: true,
  items: [{ name: 'Cheese', quantity: 1, unitPrice: 525.7, total: 525.7 }],
};
async function stored(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('mk-2');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise<
        {
          id: string;
          comment?: string;
          receiptOrganizationName?: string;
          receiptAddress?: string;
          amount: number;
          purchaseItems?: { name: string }[];
        }[]
      >((resolve, reject) => {
        const read = db.transaction('transactions').objectStore('transactions').getAll();
        read.onsuccess = () => resolve(read.result.filter((item) => !item.deleted));
        read.onerror = () => reject(read.error);
      });
    } finally {
      db.close();
    }
  });
}
async function holdDetails(page: Page) {
  let pending: Route | undefined;
  let attempts = 0;
  await page.route('**/api/receipts/serbia', (route) => {
    attempts++;
    pending = route;
  });
  return {
    get attempts() {
      return attempts;
    },
    async release(value = details) {
      await expect.poll(() => !!pending).toBe(true);
      if (!pending) throw new Error('Missing receipt request');
      await pending.fulfill({ json: value });
    },
  };
}
async function scan(page: Page, url = sample) {
  const scanner = page.getByTestId('ReceiptScanner');
  await scanner.locator('[name=receipt-link]').fill(url);
  await expect(page.getByTestId('ReceiptPreview')).toBeVisible();
  await scanner.getByRole('button', { name: 'Fill operation', exact: true }).click();
  await expect(scanner).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Test camera denied', 'NotAllowedError');
      };
  });
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts: [{ id: 'rsd', name: 'RSD account', currency: 'RSD' }],
      categories: [{ id: 'shop', name: 'Shop', type: 'OUT' }],
    }),
  );
  await page.getByRole('link', { name: 'Accounts', exact: true }).click();
  await page.getByTestId('AddOperationButton').click();
  await selectAccountAsync(page, 'SourceAccountSelect', 'RSD account');
  await page
    .getByTestId('PurchaseContentsSection')
    .getByRole('button', { name: /Purchase contents/ })
    .click();
  await page.getByTestId('ScanReceiptQrButton').click();
});

test('continues into the open draft and preserves a comment written while loading', async ({ page }, testInfo) => {
  const held = await holdDetails(page);
  await scan(page);
  await expect(page.getByTestId('PurchaseContentsSection').getByRole('status')).toHaveText('Loading receipt details…');
  await page.locator('[name=comment]').fill('My draft comment');
  await held.release();
  await expect(page.getByTestId('PurchaseItemName')).toHaveValue('Cheese');
  await expect(page.locator('[name=comment]')).toHaveValue('My draft comment');
  await expect(page.getByTestId('PurchaseContentsSection').getByRole('status')).toHaveCount(0);
  expect(held.attempts).toBe(1);
  expect(await stored(page)).toHaveLength(0);
  await page.getByTestId('PurchaseContentsSection').scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('receipt-background-draft-390px.png') });
});

for (const comment of ['', 'Manual comment']) {
  test(`updates an already saved operation after unmount with ${comment ? 'a non-empty' : 'an empty'} comment`, async ({
    page,
  }, testInfo) => {
    const held = await holdDetails(page);
    await scan(page);
    const form = getTransactionFormLocators(page);
    await form.categorySelect.getByRole('button', { name: 'Shop', exact: true }).click();
    await form.commentInput.fill(comment);
    await form.createButton.click();
    await expect(page).toHaveURL(/\/accounts/);
    await expect.poll(async () => (await stored(page)).length).toBe(1);
    await held.release();
    await expect.poll(async () => (await stored(page))[0]?.purchaseItems?.[0]?.name).toBe('Cheese');
    expect((await stored(page))[0]).toMatchObject({
      comment: comment || 'Receipt store',
      amount: 525.7,
      receiptOrganizationName: 'Receipt store',
      receiptAddress: 'Street 1, Town',
    });
    expect(held.attempts).toBe(1);
    const id = (await stored(page))[0].id;
    await page.reload({ waitUntil: 'networkidle' });
    expect((await stored(page))[0]?.purchaseItems?.[0]?.name).toBe('Cheese');
    await page.goto(`/transactions/edit?id=${id}`, { waitUntil: 'networkidle' });
    await page
      .getByTestId('PurchaseContentsSection')
      .getByRole('button', { name: /Purchase contents/ })
      .click();
    await expect(page.getByTestId('PurchaseItemName')).toHaveValue('Cheese');
    await page.getByTestId('PurchaseContentsSection').scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('receipt-background-saved-390px.png') });
  });
}

test('ignores a pending response after the receipt link was manually changed', async ({ page }) => {
  const held = await holdDetails(page);
  await scan(page);
  await page.getByTestId('ReceiptUrlInput').fill('https://example.com/another-receipt');
  await held.release();
  await expect(page.getByTestId('PurchaseContentsSection').getByRole('status')).toHaveCount(0);
  await expect(page.getByTestId('PurchaseItem')).toHaveCount(0);
  await expect(page.locator('[name=comment]')).toHaveValue('');
});

test('a newly scanned receipt owns the draft instead of an older pending response', async ({ page }) => {
  let previous: Route | undefined;
  await page.route('**/api/receipts/serbia', (route) => {
    if (route.request().postDataJSON().url === sample) {
      previous = route;
      return;
    }
    return route.fulfill({
      json: {
        ...details,
        merchant: 'Second store',
        items: [{ name: 'New item', quantity: 1, unitPrice: 2055, total: 2055 }],
      },
    });
  });
  await scan(page);
  await page.getByTestId('ReceiptUrlInput').fill('');
  await page.getByTestId('ScanReceiptQrButton').click();
  const scanner = page.getByTestId('ReceiptScanner');
  await scanner.locator('[name=receipt-link]').fill(another);
  await expect(page.getByTestId('ReceiptJournal')).toBeVisible();
  await scanner.getByRole('button', { name: 'Fill operation', exact: true }).click();
  if (!previous) throw new Error('Missing first request');
  await previous.fulfill({ json: details }).catch(() => {}); // Its cancellation is expected after replacement.
  await expect(page.getByTestId('PurchaseItemName')).toHaveValue('New item');
  await expect(page.locator('[name=comment]')).toHaveValue('Second store');
});
