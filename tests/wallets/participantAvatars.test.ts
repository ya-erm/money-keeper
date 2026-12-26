import { expect, test } from '@tests/fixtures';
import { importMockDataAsync } from '@tests/helpers';
import { mockData } from '@tests/mock';
import type { Page } from '@playwright/test';

const profile = { id: 'alex', name: 'Alex User', currency: 'EUR', allocationPreset: 'first', accountsOrder: [] };
async function seed(page: Page) {
  await importMockDataAsync(page, JSON.stringify({ ...JSON.parse(mockData), participants: [profile] }));
}
async function exportData(page: Page) {
  await page.goto('/settings/import-export', { waitUntil: 'networkidle' });
  await page.getByTestId('ShowExportTextAreaButton').click();
  return JSON.parse(await page.getByTestId('ExportTextArea').inputValue());
}
async function pickIcon(page: Page, icon = 'mdi:cat') {
  await page.getByTestId('ParticipantIconButton').click();
  await page.getByTestId('ParticipantIconPicker').locator(`[data-testid=IconChoice][data-id="${icon}"]`).click();
  await page.getByTestId('ApplyAvatar').click();
  await expect(page.getByTestId('ParticipantIconPicker')).toHaveCount(0);
}
async function pickColor(page: Page, color: string) {
  await page.getByTestId('ParticipantIconButton').click();
  await page.locator('[name=participant-avatar-color]').fill(color);
  await page.getByTestId('ApplyAvatar').click();
}

test('saves participant avatar color and icon through reload and JSON export/import', async ({
  page,
  context,
}, testInfo) => {
  await seed(page);
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await page.getByTestId('ParticipantPicker').selectOption('alex');
  await page.getByRole('link', { name: 'Edit Alex User', exact: true }).click();
  await pickColor(page, '#2563eb');
  const avatar = page.getByTestId('ParticipantAvatar');
  await expect(avatar).toHaveCSS('background-color', 'rgb(37, 99, 235)');
  await expect(avatar).toHaveCSS('color', 'rgb(255, 255, 255)');
  await pickIcon(page);
  await expect(avatar).toHaveAttribute('data-icon', 'mdi:cat');
  await expect(avatar.locator('svg')).toBeVisible();
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByTestId('ParticipantPicker')).toHaveValue('alex');
  const row = page.locator('[data-testid=ParticipantRow][data-id=alex]');
  await expect(row.getByTestId('ParticipantAvatar')).toHaveAttribute('data-icon', 'mdi:cat');
  await expect(row.getByTestId('ParticipantAvatar')).toHaveCSS('background-color', 'rgb(37, 99, 235)');
  const data = await exportData(page);
  const saved = data.participants.find((item: { id: string }) => item.id === 'alex');
  expect(saved).toMatchObject({ ...profile, avatarColor: '#2563eb', avatarIcon: 'mdi:cat' });
  data.participants = [{ ...saved, id: 'imported-profile', name: 'Imported profile' }];
  await importMockDataAsync(page, JSON.stringify(data));
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  const imported = page.locator('[data-testid=ParticipantRow][data-id=imported-profile]');
  await expect(imported.getByTestId('ParticipantAvatar')).toHaveAttribute('data-icon', 'mdi:cat');
  await expect(imported.getByTestId('ParticipantAvatar')).toHaveCSS('background-color', 'rgb(37, 99, 235)');
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: new URL(page.url()).origin }]);
  await page.goto('/settings/participants/edit?id=alex', { waitUntil: 'networkidle' });
  await page.getByTestId('ParticipantIconButton').click();
  await expect(page.getByText('Цвет аватарки', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('participant-avatar-editor-ru-390px.png') });
  await page.goto('/settings/participants', { waitUntil: 'networkidle' });
  await page.screenshot({ path: testInfo.outputPath('participant-avatar-list-390px.png') });
});

test('new participants can choose a custom icon and restore initials while keeping their color', async ({ page }) => {
  await seed(page);
  await page.goto('/settings/participants/create', { waitUntil: 'networkidle' });
  await page.locator('[name=participant-name]').fill('Jane Doe');
  await pickColor(page, '#000000');
  await page.getByTestId('ParticipantIconButton').click();
  const picker = page.getByTestId('ParticipantIconPicker');
  await picker.getByRole('button', { name: 'Custom', exact: true }).click();
  await picker.locator('[name=icon]').fill('mdi:dog');
  await picker.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByTestId('ApplyAvatar').click();
  await expect(picker).toHaveCount(0);
  await expect(page.getByTestId('ParticipantAvatar')).toHaveAttribute('data-icon', 'mdi:dog');
  await expect(page.getByTestId('ParticipantAvatar')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.getByTestId('ParticipantIconButton').click();
  await page.getByTestId('ParticipantIconPicker').getByRole('button', { name: 'Recommended', exact: true }).click();
  await page.getByTestId('ParticipantIconPicker').locator('[data-testid=IconChoice][data-id=none]').click();
  await expect(picker.locator('[data-id=none]')).toHaveText('JD');
  await expect(picker.getByRole('button', { name: /Automatic color|No background/ })).toHaveCount(0);
  await page.getByTestId('ApplyAvatar').click();
  await expect(page.getByTestId('ParticipantAvatar')).toHaveText('JD');
  await expect(page.getByTestId('ParticipantAvatar')).not.toHaveAttribute('data-icon');

  await expect(page.getByTestId('ResetParticipantIconButton')).toHaveCount(0);
  await expect(page.getByTestId('ResetParticipantColorButton')).toHaveCount(0);
  await page.getByTestId('ParticipantForm').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  const data = await exportData(page);
  const saved = data.participants.find((item: { name: string }) => item.name === 'Jane Doe');
  expect(saved).toBeDefined();
  expect(saved.avatarColor).toBe('#000000');
  expect(saved).not.toHaveProperty('avatarIcon');
});

test('back from icon selection preserves the draft and leaving without Save keeps the stored avatar unchanged', async ({
  page,
}) => {
  await seed(page);
  await page.goto('/settings/participants/edit?id=alex', { waitUntil: 'networkidle' });
  await expect(page.getByTestId('ParticipantAvatar')).toHaveText('AU');
  await page.locator('[name=participant-name]').fill('Unsaved profile');
  await pickColor(page, '#ff0000');
  await page.getByTestId('ParticipantIconButton').click();
  await page.goBack();
  await expect(page.getByTestId('ParticipantIconPicker')).toHaveCount(0);
  await expect(page.locator('[name=participant-name]')).toHaveValue('Unsaved profile');
  await expect(page.getByTestId('ParticipantAvatar')).toHaveCSS('background-color', 'rgb(255, 0, 0)');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/participants$/);
  const data = await exportData(page);
  expect(data.participants.find((item: { id: string }) => item.id === 'alex')).toMatchObject(profile);
  expect(data.participants.find((item: { id: string }) => item.id === 'alex')).not.toHaveProperty('avatarColor');
});

test('transparent photo preview retains alpha and stays local until save', async ({ page }) => {
  await seed(page);
  await page.goto('/settings/participants/edit?id=alex', { waitUntil: 'networkidle' });
  const uploads: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().endsWith('/api/v2/avatars')) uploads.push(req.url());
  });
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 600;
    canvas.getContext('2d')!.fillRect(300, 150, 300, 300);
    return canvas.toDataURL().split(',')[1];
  });
  await page.getByTestId('ParticipantIconButton').click();
  await page
    .getByTestId('ParticipantPhotoInput')
    .setInputFiles({ name: 'square.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByTestId('ApplyCrop').click();
  await page.locator('[name=participant-avatar-color]').fill('#2563eb');
  await page.getByTestId('ApplyAvatar').click();
  const img = page.getByTestId('ParticipantAvatar').locator('img');
  await expect(img).toBeVisible();
  expect(
    await img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(el, 0, 0);
      return [
        el.naturalWidth,
        el.naturalHeight,
        ctx.getImageData(0, 0, 1, 1).data[3],
        ctx.getImageData(256, 256, 1, 1).data[3],
      ];
    }),
  ).toEqual([512, 512, 0, 255]);
  await pickIcon(page);
  await expect(img).toHaveCount(0);
  expect(uploads).toEqual([]);
});

test('drag and zoom before applying an avatar crop', async ({ page, context }, testInfo) => {
  await seed(page);
  await context.addCookies([{ name: 'locale', value: 'ru-RU', url: new URL(page.url()).origin }]);
  await page.goto('/settings/participants/edit?id=alex', { waitUntil: 'networkidle' });
  await page.getByTestId('ParticipantIconButton').click();
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 600;
    const ctx = c.getContext('2d')!;
    const sky = ctx.createLinearGradient(0, 0, 0, 500);
    sky.addColorStop(0, '#5276c4');
    sky.addColorStop(1, '#ffd7bc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1200, 600);
    ctx.fillStyle = '#ffdd75';
    ctx.beginPath();
    ctx.arc(750, 300, 65, 0, 2 * Math.PI);
    ctx.fill();
    for (const [i, color] of ['#6968a1', '#38447b', '#1c295e'].entries()) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 600);
      for (let x = 0; x <= 1200; x++) ctx.lineTo(x, 390 + i * 62 + Math.sin(x / 90 + i * 3) * 38);
      ctx.lineTo(1200, 600);
      ctx.fill();
    }
    return c.toDataURL().split(',')[1];
  });
  const file = { name: 'sky.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
  await page.getByTestId('ParticipantPhotoInput').setInputFiles(file);
  const crop = page.getByTestId('AvatarCrop');
  await crop.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(crop).toHaveCount(0);
  await expect(page.getByTestId('ParticipantIconPicker').locator('img')).toHaveCount(0);
  await page.getByTestId('ParticipantPhotoInput').setInputFiles(file);
  await crop.getByRole('slider').fill('1.5');
  const canvas = crop.locator('canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.375, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.screenshot({ path: testInfo.outputPath('crop.png') });
  await page.getByTestId('ApplyCrop').click();
  await expect(crop).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('preview.png') });
  await page.getByTestId('ApplyAvatar').click();
  const img = page.getByTestId('ParticipantForm').locator('img[src^="blob:"]');
  await expect(img).toBeVisible();
  expect(
    await img.evaluate(async (el: HTMLImageElement) => {
      await el.decode();
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.drawImage(el, -256, -256);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    }),
  ).toEqual([255, 221, 117, 255]);
});
