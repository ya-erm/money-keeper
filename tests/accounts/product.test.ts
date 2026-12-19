import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync, selectCurrency } from '@tests/helpers';

test.use({ locale: 'ru-RU' });
test.setTimeout(60_000);

test('deposit dates, renewal and rate survive editing and hiding the balance', async ({ page }, testInfo) => {
  await openPathAsync(page, '/accounts?action=create');
  const form = page.getByTestId('AccountForm');
  const editor = page.getByTestId('AccountEditorPortal');
  const field = (name: string) => form.locator(`[name="${name}"]`);
  const save = form.locator('button[type="submit"]');
  const done = editor.getByRole('button', { name: 'Готово', exact: true });
  const archive = form.getByRole('button', { name: 'В архив', exact: true });
  await expect(done).toBeDisabled();
  await expect(save).toBeDisabled();
  await expect(archive).toHaveCount(0);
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
  await done.click();
  await expect(form).toBeVisible();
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
  await done.click();
  await expect(form).toHaveCount(0);
  const summary = card.getByTestId('AccountProduct');
  await expect(summary.locator('svg')).toHaveCount(1);
  await expect(summary).toHaveCSS('color', 'rgb(127, 127, 127)');
  await expect(summary.locator('svg')).toHaveCSS('color', 'rgb(127, 127, 127)');
  await expect(summary).toHaveText('Вклад');
  const details = card.getByTestId('AccountProductDetails');
  await expect(details).toContainText('12,5% годовых');
  await expect(details).toContainText('31.01.2026 – 31.01.2027');
  await expect(details).toContainText('Автопродление');
  await page.screenshot({ path: testInfo.outputPath('deposit-card-390.png'), animations: 'disabled' });
  await options.click();
  await page.locator('.modal').getByText('Скрыть сумму', { exact: true }).click();
  await expect(summary).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await edit();
  await expect(field('annualRate')).toHaveValue('12,5');
  await expect(field('termMonths')).toHaveValue('12');
  await expect(form.getByLabel('Автопродление')).toBeChecked();
  await save.scrollIntoViewIfNeeded();
  const archiveBox = await archive.boundingBox();
  const saveBox = await save.boundingBox();
  if (!archiveBox || !saveBox) throw new Error('Missing account actions');
  expect(archiveBox.y + archiveBox.height).toBeLessThanOrEqual(saveBox.y);
  expect(saveBox.width).toBe((await form.locator('.account-name-row').boundingBox())?.width);
  await expect(archive).toHaveCSS('color', 'rgb(220, 53, 69)');
  await expect(archive).toHaveCSS('box-shadow', 'none');
  await expect(archive).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.screenshot({ path: testInfo.outputPath('deposit-edit-390.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 1280, height: 910 });
  await expect(editor.locator('main')).toHaveCSS('max-width', '480px');
  await page.screenshot({ path: testInfo.outputPath('deposit-edit-1280.png'), animations: 'disabled' });
  await field('maturesOn').fill('2027-01-25');
  await done.click();
  await expect(details).toContainText('25.01.2027');
  await page.setViewportSize({ width: 390, height: 844 });
  await edit();
  await expect(field('termMonths')).toHaveValue('');
  await expect(field('maturesOn')).toHaveValue('2027-01-25');
  await pick('Накопительный счёт');
  await expect(field('termMonths')).toHaveCount(0);
  await checkRow();
  await page.setViewportSize({ width: 320, height: 680 });
  await checkRow();
  await expect(done).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath('savings-edit-320.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await field('annualRate').fill('0');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveClass(/dark-mode/);
  await field('annualRate').blur();
  await page.screenshot({ path: testInfo.outputPath('savings-edit-390.png'), animations: 'disabled' });
  await save.click();
  await expect(summary).toHaveText('Накопительный счёт');
  await expect(details).toHaveText('0% годовых');
  await page.getByRole('link', { name: 'Список счетов', exact: true }).click();
  await expect(page.getByTestId('AccountProduct').locator('svg')).toHaveCount(1);
  await expect(page.getByTestId('AccountProduct')).toHaveText('Накопительный счёт · 0%');
  await openPathAsync(page, '/accounts');
  await edit();
  await pick('Вклад');
  await expect(field('openedOn')).toHaveValue('');
  await expect(form.getByLabel('Автопродление')).not.toBeChecked();
  await pick('Не указан');
  await save.click();
  await expect(form).toHaveCount(0);
  await expect(summary).toHaveCount(0);
  await edit();
  await archive.click();
  const confirm = page.getByRole('dialog', { name: 'Переместить счёт «Сбережения» в архив?' });
  await confirm.getByRole('button', { name: 'В архив', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(card.getByTitle('В архиве')).toBeVisible();
});

const accountListData = JSON.stringify({
  accounts: [
    { id: 'cash', name: 'Наличные', currency: 'RSD', icon: 'mdi:cash', color: '#d5eddb', product: { type: 'cash' } },
    { id: 'card', name: 'Основная карта', currency: 'EUR', color: '#244878', product: { type: 'bank' } },
    { id: 'old', name: 'Старый счёт', currency: 'EUR', archived: true },
    {
      id: 'savings',
      name: 'Сбережения',
      icon: 'mdi:bank-outline',
      color: '#f8e1ae',
      currency: 'RUB',
      product: { type: 'savings', annualRate: 5 },
    },
    {
      id: 'deposit',
      name: 'Вклад',
      icon: 'mdi:bank-outline',
      color: '#e4defa',
      currency: 'EUR',
      product: { type: 'deposit', annualRate: 3.75, autoRenew: false },
    },
  ],
  categories: [{ id: 'income', name: 'Доход', type: 'IN' }],
  operations: [
    { id: 'cash-in', categoryId: 'income', accountId: 'cash', date: '2024-01-01T10:00:00Z', amount: 5400 },
    { id: 'card-in', categoryId: 'income', accountId: 'card', date: '2024-01-01T10:00:00Z', amount: 840.75 },
    { id: 'deposit-in', categoryId: 'income', accountId: 'deposit', date: '2024-01-01T10:00:00Z', amount: 2000 },
    { id: 'fund', categoryId: 'income', accountId: 'savings', date: '2024-01-01T10:00:00Z', amount: 12345.67 },
  ],
});

test('savings rate fits on one line in the mobile account list', async ({ page }, testInfo) => {
  await importMockDataAsync(page, accountListData);
  await openPathAsync(page, '/accounts/list');
  const row = page.getByRole('button', { name: 'Сбережения', exact: true });
  const product = row.getByTestId('AccountProduct');
  await expect(product).toHaveText('Накопительный счёт · 5%');
  await expect(row).toContainText('345.67 RUB');
  await expect(page.getByTestId('AccountSortList')).toHaveCSS('row-gap', '10px');
  const type = product.locator('.type');
  const rate = product.locator('.rate');
  const balance = row.locator('.money-value');
  await expect(rate).toHaveText('· 5%');
  await expect(type).toHaveCSS('text-overflow', 'ellipsis');
  for (const width of [390, 320, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const rowBox = await row.boundingBox();
    const rateBox = await rate.boundingBox();
    const typeBox = await type.boundingBox();
    const balanceBox = await balance.boundingBox();
    if (!rowBox || !rateBox || !typeBox || !balanceBox) throw new Error('Missing account list details');
    expect(balanceBox.y + balanceBox.height / 2).toBeCloseTo(rowBox.y + rowBox.height / 2, 0);
    expect(typeBox.y).toBeCloseTo(rateBox.y, 0);
    expect(rateBox.x + rateBox.width).toBeLessThan(balanceBox.x);
    expect(await type.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(width < 768);
    await page.screenshot({ path: testInfo.outputPath(`account-list-rate-${width}.png`), animations: 'disabled' });
  }
});

test('account icon contrast stays the same when switching themes', async ({ page }, testInfo) => {
  await importMockDataAsync(page, accountListData);
  await openPathAsync(page, '/accounts/list');
  await page.getByText('Архивные счета', { exact: true }).click();
  await page.mouse.move(0, 0);
  const icon = (name: string) => page.getByRole('button', { name, exact: true }).locator('.account-icon svg');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(icon('Сбережения')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await expect(icon('Основная карта')).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(icon('Старый счёт')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await page.screenshot({ path: testInfo.outputPath(`accounts-${colorScheme}-390.png`), animations: 'disabled' });
  }
});

test('account card puts the type before tags, with centered balance and separate rate', async ({ page }, info) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts: [
        {
          id: 'fund',
          name: 'Резерв',
          currency: 'RUB',
          icon: 'mdi:bank-outline',
          color: '#f8e1ae',
          product: { type: 'savings', annualRate: 5 },
          tagIds: ['home', 'daily'],
        },
      ],
      accountTags: [
        { id: 'home', name: 'Дом' },
        { id: 'daily', name: 'Сбережения' },
      ],
      categories: [{ id: 'income', name: 'Доход', type: 'IN' }],
      operations: [
        { id: 'fund-in', categoryId: 'income', accountId: 'fund', date: '2024-01-01T10:00:00Z', amount: 12345.67 },
      ],
    }),
  );
  await openPathAsync(page, '/accounts?account-card=fund');
  const card = page.getByTestId('AccountCard');
  const name = card.getByTestId('AccountName');
  const type = card.getByTestId('AccountProduct');
  const tags = card.locator('.account-tags');
  const balance = card.getByTestId('AccountBalanceToggle');
  const details = card.getByTestId('AccountProductDetails');
  await expect(type).toHaveText('Накопительный счёт');
  await expect(tags).toHaveText('#Дом #Сбережения');
  await expect(details).toHaveText('5% годовых');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const [frame, title, product, labels, total, rate] = await Promise.all(
      [card, name, type, tags, balance, details].map((el) => el.boundingBox()),
    );
    if (!frame || !title || !product || !labels || !total || !rate) throw new Error('Missing account card contents');
    expect(product.y - (title.y + title.height)).toBeCloseTo(2, 0);
    expect(labels.y - (product.y + product.height)).toBeCloseTo(2, 0);
    expect(labels.y + labels.height).toBeLessThan(total.y);
    expect(total.y + total.height / 2).toBeCloseTo(frame.y + frame.height / 2, 0);
    expect(total.y + total.height).toBeLessThan(rate.y);
    expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`account-type-tags-${width}.png`), animations: 'disabled' });
  }
});
