import { expect, test } from '@tests/fixtures';
import type { Page } from '@playwright/test';
import { openPathAsync } from '@tests/helpers';

const getLocators = (page: Page) => {
  const form = page.getByTestId('AccountForm');
  return {
    form,
    nameInput: form.locator('input[name="name"]'),
    iconButton: form.getByTestId('AccountIconButton'),
    currencyInput: form.locator('input[name="currency"]'),
    colorInput: form.locator('input[name="color"]'),
    submitButton: form.locator('button[type="submit"]'),
    accountCardName: page.locator('[data-testId="AccountName"]'),
  };
};

test.describe('Accounts > Create', () => {
  test('name and currency are required', async ({ page }) => {
    await openPathAsync(page, '/accounts?action=create');

    const { nameInput, currencyInput } = getLocators(page);

    expect(await nameInput.getAttribute('required')).toBe('');
    expect(await currencyInput.getAttribute('required')).toBe('');
  });

  test('create new account', async ({ page }) => {
    await openPathAsync(page, '/accounts?action=create');

    const { form, nameInput, currencyInput, iconButton, colorInput, submitButton, accountCardName } = getLocators(page);

    const accountName = 'Bank card';

    await nameInput.fill(accountName);
    await currencyInput.fill('USD');
    await iconButton.click();
    const picker = page.getByTestId('AccountIconPicker');
    await picker.getByRole('button', { name: 'mdi:credit-card-outline', exact: true, includeHidden: true }).click();
    await expect(picker).toHaveCount(0);
    await colorInput.fill('#cccccc');
    await expect.soft(page).toHaveScreenshot('1-account-create-form-filled.png');
    await submitButton.click();

    await expect(form).toHaveCount(0);
    await expect(accountCardName.filter({ hasText: accountName })).toBeVisible();
    await expect.soft(page).toHaveScreenshot('2-account-created-card.png');

    await page.reload({ waitUntil: 'networkidle' });

    await expect(accountCardName.filter({ hasText: accountName })).toBeVisible();
  });
});
