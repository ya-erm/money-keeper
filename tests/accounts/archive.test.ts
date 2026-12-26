import { expect, test } from '@tests/fixtures';
import { importMockDataAsync, openPathAsync } from '@tests/helpers';

test.use({ locale: 'ru-RU' });
test.setTimeout(60_000);

test('archive requires confirmation, and saving an archived account keeps it archived', async ({ page }, info) => {
  await importMockDataAsync(
    page,
    JSON.stringify({
      accounts: [
        {
          id: 'coin',
          name: 'TON',
          currency: 'TON',
          product: { type: 'crypto' },
          color: '#75c7f0',
          icon: 'mdi:wallet-outline',
          tagIds: ['crypto'],
        },
      ],
      accountTags: [
        { id: 'crypto', name: 'Крипто' },
        { id: 'daily', name: 'Повседневные' },
      ],
    }),
  );
  await openPathAsync(page, '/accounts?account-card=coin');
  const card = page.getByTestId('AccountCard');
  const form = page.getByTestId('AccountForm');
  const edit = async () => {
    await card.getByRole('button', { name: 'Дополнительные опции' }).click();
    await page.locator('.modal').getByText('Редактировать', { exact: true }).click();
    await expect(form).toBeVisible();
  };
  const name = form.getByRole('textbox', { name: 'Название', exact: true });
  const archive = form.getByRole('button', { name: 'В архив', exact: true });
  const confirm = page.getByRole('dialog', { name: 'Переместить счёт «TON» в архив?' });
  const archived = card.getByTitle('В архиве');
  await edit();
  const label = await form.getByText('Название', { exact: true }).boundingBox();
  const input = await name.boundingBox();
  if (!label || !input) throw new Error('Missing account name');
  expect(label.y + label.height).toBeLessThan(input.y);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('account-edit-label-390.png'), animations: 'disabled' });
  await archive.click();
  await expect(confirm).toBeVisible();
  await expect(confirm.locator('button')).toHaveText(['Отмена', 'В архив']);
  const confirmArchive = confirm.getByRole('button', { name: 'В архив', exact: true });
  await expect(confirmArchive).toHaveCSS('color', 'rgb(220, 53, 69)');
  await expect(confirmArchive).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(confirmArchive).toHaveCSS('box-shadow', /rgb\(220, 53, 69\)/);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('account-archive-confirm-390.png'), animations: 'disabled' });
  await confirm.getByRole('button', { name: 'Отмена' }).click();
  await expect(confirm).toBeHidden();
  await expect(name).toHaveValue('TON');
  await expect(archived).toHaveCount(0);
  await archive.click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await expect(form).toBeVisible();
  await archive.click();
  await confirmArchive.click();
  await expect(form).toHaveCount(0);
  await expect(archived).toBeVisible();
  await edit();
  const status = form.getByText('В архиве', { exact: true });
  const restore = form.getByRole('button', { name: 'Восстановить' });
  const remove = form.getByRole('button', { name: 'Удалить' });
  const save = form.getByRole('button', { name: 'Сохранить' });
  const [statusBox, restoreBox, deleteBox, saveBox, row] = await Promise.all(
    [status, restore, remove, save, form.locator('.account-name-row')].map((el) => el.boundingBox()),
  );
  if (!statusBox || !restoreBox || !deleteBox || !saveBox || !row) throw new Error('Missing archived account actions');
  expect(statusBox.y + statusBox.height).toBeLessThanOrEqual(restoreBox.y);
  expect(restoreBox.y).toEqual(deleteBox.y);
  expect(deleteBox.x + deleteBox.width).toBeLessThan(restoreBox.x);
  expect(deleteBox.y + deleteBox.height).toBeLessThan(saveBox.y);
  expect(saveBox.width).toEqual(row.width);
  await expect(save).toHaveClass(/primary/);
  await expect(save).toHaveClass(/solid/);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('account-archived-390.png'), animations: 'disabled' });
  await name.fill('TON 2');
  await save.click();
  await expect(form).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.stringify(history.state))).not.toContain('subScreens');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(card).toContainText('TON 2');
  await expect(archived).toBeVisible();
  await edit();
  await remove.click();
  const confirmDelete = page.locator('.modal button').filter({ hasText: 'Удалить счёт' });
  await expect(confirmDelete.locator('..').locator('button')).toHaveText(['Отмена', 'Удалить счёт']);
  await expect(confirmDelete).toHaveCSS('background-color', 'rgb(220, 53, 69)');
  await page.mouse.move(0, 0);
  await page.screenshot({ path: info.outputPath('account-delete-confirm-390.png'), animations: 'disabled' });
  await page.locator('.modal').getByText('Отмена', { exact: true }).click();
  await expect(form).toBeVisible();
  await restore.click();
  await expect(form).toHaveCount(0);
  await expect(archived).toHaveCount(0);
  await expect(card).toContainText('TON 2');
});
