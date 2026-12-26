import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync } from '@tests/helpers';

test.use({ locale: 'ru-RU', viewport: { width: 390, height: 844 } });
test.setTimeout(60_000);

test.beforeEach(async ({ page }) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts: [
        {
          id: 'cash',
          name: 'Наличные',
          icon: 'mdi:cash',
          currency: 'USD',
          color: '#b8dfc7',
          product: { type: 'cash' },
        },
        { id: 'card', name: 'Основная карта', currency: 'EUR', color: '#a7c8fa', product: { type: 'bank' } },
        {
          id: 'save',
          name: 'Резерв',
          currency: 'USD',
          icon: 'mdi:piggy-bank-outline',
          color: '#ffd795',
          product: { type: 'savings', annualRate: 5 },
        },
        { id: 'old', name: 'Старый счёт', currency: 'EUR', color: '#e4c4ef' },
        { id: 'empty', name: 'Архив', currency: 'USD', archived: true },
      ],
      categories: [{ id: 'income', name: 'Доход', type: 'IN' }],
      operations: ['cash', 'card', 'save', 'old'].map((accountId, i) => ({
        id: 'income-' + i,
        accountId,
        categoryId: 'income',
        date: '2024-01-15T12:00:00Z',
        amount: [200, 150, 400, 50][i],
      })),
      currencyRates: [{ id: 'rate', cur1: 'EUR', cur2: 'USD', rate: 2 }],
      groupings: [
        {
          id: 'manual',
          name: 'Бюджет',
          groups: [
            { id: 'main', name: 'Расходы', color: '#5ea5ef', accountIds: ['cash', 'card'] },
            { id: 'rest', name: 'Сбережения', color: '#8cc8a2', accountIds: ['card', 'save'] },
          ],
        },
      ],
    }),
  );
  await openPathAsync(page, '/analytics/accounts');
  await expect(page.locator('tbody .account-name')).toHaveCount(5);
});

test('automatic groupings preserve converted totals and remember the choice', async ({ page }, info) => {
  const chooser = page.getByTestId('SelectGrouping');
  const picker = page.getByTestId('GroupingPicker');
  const choose = async (name: string) => {
    await chooser.click();
    await picker.getByRole('button', { name, exact: true }).click();
    await expect(chooser).toHaveText(name);
  };
  const total = page.locator('tfoot');
  await expect(total).toContainText(/1\s?000/);
  const original = (await total.textContent()) ?? '';
  const row = await chooser.boundingBox();
  const footer = await total.boundingBox();
  if (!row || !footer) throw new Error('Missing grouping control or total');
  expect(row.y).toBeGreaterThanOrEqual(footer.y + footer.height);
  await choose('По валюте');
  const usd = page.locator('tbody[data-group-id="auto:currency:USD"]');
  await expect(usd.locator('.account-name')).toHaveText(['Резерв', 'Наличные', 'Архив']);
  await expect(usd.locator('th').nth(1)).toContainText('600');
  await expect(page.locator('tbody[data-group-id="auto:currency:EUR"] .account-name')).toHaveCount(2);
  await page.screenshot({ path: info.outputPath('grouping-currency-390.png'), animations: 'disabled' });
  await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).not.toContain('subScreens');
  await page.reload();
  await expect(chooser).toHaveText('По валюте');
  await choose('По типу счёта');
  await expect(page.locator('tbody[data-group-id="auto:type:savings"] th').first()).toHaveText('Накопительный счёт');
  await expect(page.locator('tbody[data-group-id="auto:type:"] .account-name')).toHaveText(['Старый счёт', 'Архив']);
  await expect(total).toHaveText(original);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('grouping-type-390.png'), animations: 'disabled' });
  await chooser.click();
  await expect(picker.getByRole('button', { name: 'По типу счёта', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('grouping-picker-390.png'), animations: 'disabled' });
  await picker.getByRole('button', { name: 'Без группировки' }).click();
  await expect(page.locator('tbody th')).toHaveCount(0);
  await expect(total).toHaveText(original);
});

test('editing overlapping groups assigns each account once and exposes omissions', async ({ page }, info) => {
  const chooser = page.getByTestId('SelectGrouping');
  const picker = page.getByTestId('GroupingPicker');
  const editor = page.getByTestId('GroupingEditor');
  const edit = async () => {
    await chooser.click();
    await picker.getByRole('button', { name: 'Редактировать Бюджет' }).click();
  };
  await edit();
  const card = editor.getByRole('combobox', { name: 'Основная карта · EUR' });
  await expect(card).toHaveValue('main');
  const cardRow = editor
    .getByTestId('GroupingAccount')
    .filter({ has: page.getByText('Основная карта', { exact: true }) });
  await expect(cardRow.locator('small')).toHaveText('150 EUR');
  await expect(editor.getByTestId('GroupingAccount').filter({ hasText: 'Архив' }).locator('small')).toContainText(
    '0 USD',
  );
  await expect(editor.locator('.notice')).toBeVisible();
  await card.selectOption('rest');
  const filter = editor.getByRole('button', { name: 'Без группы · 2' });
  await filter.click();
  await expect(editor.getByTestId('GroupingAccount')).toHaveCount(2);
  const search = editor.locator('input[name=accountSearch]');
  await search.fill('eur');
  await search.press('Enter');
  await expect(editor.getByTestId('GroupingAccount')).toHaveCount(1);
  await editor.getByRole('combobox').selectOption('main');
  await search.fill('');
  await editor.getByRole('button', { name: 'Без группы · 1' }).click();
  await editor.getByRole('button', { name: 'Готово' }).click();
  await expect(chooser).toHaveText('Бюджет');
  await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).not.toContain('subScreens');
  await page.reload();
  await expect(page.locator('tbody[data-group-id="main"] .account-name')).toHaveText(['Наличные', 'Старый счёт']);
  await expect(page.locator('tbody[data-group-id="rest"] .account-name')).toHaveText(['Резерв', 'Основная карта']);
  await expect(page.locator('tbody .account-name')).toHaveCount(5);
  await expect(page.locator('tbody th').getByText('Без группы')).toBeVisible();
  await edit();
  await expect(card).toHaveValue('rest');
  await expect(editor.locator('.notice')).toHaveCount(0);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('grouping-editor-390.png'), animations: 'disabled' });
  await editor.getByRole('button', { name: 'Удалить группу Сбережения' }).click();
  await expect(card).toHaveValue('');
  await expect(editor.getByRole('button', { name: 'Без группы · 3' })).toBeVisible();
  await page.goBack();
  await expect(editor).toBeHidden();
  await picker.getByRole('button', { name: 'Бюджет', exact: true }).click();
  await expect(page.locator('tbody[data-group-id="rest"] .account-name')).toHaveCount(2);
  await page.getByRole('button', { name: 'Скрыть суммы' }).click();
  await edit();
  await expect(cardRow.locator('small')).toContainText('******');
  await expect(cardRow.locator('small')).toContainText('EUR');
  await expect(cardRow.locator('small')).not.toContainText('150');
});

test('create a grouping from analytics and apply it immediately', async ({ page }, info) => {
  const chooser = page.getByTestId('SelectGrouping');
  await chooser.click();
  await page.getByTestId('GroupingPicker').getByRole('button', { name: 'Добавить группировку' }).click();
  const editor = page.getByTestId('GroupingEditor');
  await expect(editor.getByRole('button', { name: 'Готово' })).toBeDisabled();
  await editor.locator('input[name=name]').fill('По назначению');
  const names = editor.locator('input[name=groupName]');
  await names.first().fill('Повседневные');
  await editor.getByRole('button', { name: 'Добавить группу' }).click();
  await names.last().fill('Повседневные');
  await expect(editor.getByRole('alert')).toBeVisible();
  await names.last().fill('Запас');
  await editor.getByRole('combobox', { name: 'Наличные · USD' }).selectOption({ label: 'Повседневные' });
  await editor.getByRole('combobox', { name: 'Резерв · USD' }).selectOption({ label: 'Запас' });
  await names.last().blur();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveClass(/dark-mode/);
  await page.screenshot({ path: info.outputPath('grouping-dark-390.png'), animations: 'disabled' });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.screenshot({ path: info.outputPath('grouping-desktop.png'), animations: 'disabled' });
  await editor.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(chooser).toHaveText('По назначению');
  await expect(page.locator('tbody .account-name')).toHaveCount(5);
  await expect(page.locator('tbody th').getByText('Запас')).toBeVisible();
});

test('automatic group colors persist separately for each participant and can be reset', async ({ page }, info) => {
  const picker = page.getByTestId('GroupingPicker');
  const editor = page.getByTestId('GroupingColorEditor');
  const openColors = async (name: string) => {
    await page.getByTestId('SelectGrouping').click();
    await picker.getByRole('button', { name: 'Цвета групп · ' + name, exact: true }).click();
    await expect(editor).toBeVisible();
  };
  const save = async (name = 'Готово') => {
    await editor.getByRole('button', { name, exact: true }).click();
    await expect(picker).toBeHidden();
    await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).not.toContain('subScreens');
  };
  const usd = editor.getByLabel('Цвет USD', { exact: true });
  const badge = page.locator('tbody[data-group-id="auto:currency:USD"] th .color-badge');
  const selectParticipant = async (id: string) => {
    await openPathAsync(page, '/settings/participants');
    const select = page.getByTestId('ParticipantPicker');
    await select.selectOption(id);
    await expect(select).toBeEnabled();
    await openPathAsync(page, '/analytics/accounts');
  };
  await openColors('По валюте');
  const original = await usd.inputValue();
  await usd.fill('#254678');
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('grouping-colors-390.png'), animations: 'disabled' });
  await save();
  await expect(badge).toHaveCSS('background-color', 'rgb(37, 70, 120)');
  await page.getByRole('button', { name: 'Полоска', exact: true }).click();
  await expect(page.locator('.chart > div').filter({ hasText: 'USD' })).toHaveCSS(
    'background-color',
    'rgb(37, 70, 120)',
  );
  await page.reload();
  await expect(badge).toHaveCSS('background-color', 'rgb(37, 70, 120)');
  await page.screenshot({ path: info.outputPath('grouping-result-390.png'), animations: 'disabled' });
  await openColors('По типу счёта');
  await editor.getByLabel('Цвет Наличные', { exact: true }).fill('#008855');
  await save('Сохранить');
  await expect(page.locator('tbody[data-group-id="auto:type:cash"] th .color-badge')).toHaveCSS(
    'background-color',
    'rgb(0, 136, 85)',
  );
  await openColors('По валюте');
  await expect(usd).toHaveValue('#254678');
  await usd.fill('#ff0000');
  await editor.getByRole('button', { name: 'Назад' }).click();
  await expect(editor).toBeHidden();
  await picker.getByRole('button', { name: 'По валюте', exact: true }).click();
  await expect(badge).toHaveCSS('background-color', 'rgb(37, 70, 120)');
  await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).not.toContain('subScreens');

  await importMockDataAsync(
    page,
    JSON.stringify({
      participants: [
        { id: 'one', name: 'Аня' },
        { id: 'two', name: 'Иван' },
      ],
    }),
  );
  await selectParticipant('one');
  await openColors('По валюте');
  await expect(usd).toHaveValue(original);
  await usd.fill('#996611');
  await save();
  await selectParticipant('two');
  await expect(badge).not.toHaveCSS('background-color', 'rgb(153, 102, 17)');
  await selectParticipant('one');
  await expect(badge).toHaveCSS('background-color', 'rgb(153, 102, 17)');
  await openColors('По валюте');
  await editor.getByRole('button', { name: 'Сбросить · USD' }).click();
  await expect(usd).toHaveValue(original);
  await save();
  await page.reload();
  await openColors('По валюте');
  await expect(usd).toHaveValue(original);
});

test('narrow chart segments show the beginning of the currency code without ellipsis', async ({ page }, info) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts: [{ id: 'travel', name: 'Поездки', currency: 'GBP' }],
      currencyRates: [{ id: 'gbp-rate', cur1: 'GBP', cur2: 'USD', rate: 1.25 }],
      operations: [
        { id: 'travel-income', accountId: 'travel', categoryId: 'income', amount: 48, date: '2024-01-15T12:00:00Z' },
      ],
    }),
  );
  await openPathAsync(page, '/analytics/accounts');
  await page.getByTestId('SelectGrouping').click();
  await page.getByTestId('GroupingPicker').getByRole('button', { name: 'По валюте', exact: true }).click();
  await page.getByRole('button', { name: 'Полоска', exact: true }).click();
  const label = page.locator('.chart-label').filter({ hasText: 'GBP' });
  await expect(label).toHaveCSS('text-overflow', 'clip');
  expect(
    await label.evaluate((node) => {
      const segment = node.parentElement?.getBoundingClientRect();
      const text = node.getBoundingClientRect();
      return (
        segment &&
        node.scrollWidth > node.clientWidth &&
        Math.abs(text.left - segment.left) < 1 &&
        Math.abs(text.width - segment.width) < 1
      );
    }),
  ).toBe(true);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('grouping-narrow-390.png'), animations: 'disabled' });
});
