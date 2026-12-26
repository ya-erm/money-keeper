import { expect, test } from '@tests/fixtures';
import type { Page } from '@playwright/test';
import { openPathAsync, selectCurrency } from '@tests/helpers';

const getLocators = (page: Page) => {
  const form = page.getByTestId('AccountForm');
  return {
    form,
    nameInput: form.locator('input[name="name"]'),
    iconButton: form.getByTestId('AccountIconButton'),
    currencyField: form.getByTestId('CurrencyField'),
    colorInput: form.locator('input[name="color"]'),
    submitButton: form.locator('button[type="submit"]'),
    accountCardName: page.locator('[data-testId="AccountName"]'),
  };
};

test.describe('Accounts > Create', () => {
  test('requires a name and currency and defaults the icon background to white', async ({ page }, testInfo) => {
    await openPathAsync(page, '/accounts?action=create');

    const { nameInput, currencyField, colorInput, iconButton, submitButton } = getLocators(page);

    await expect(nameInput).toHaveAttribute('required', '');
    await expect(submitButton).toBeDisabled();
    await expect(colorInput).toHaveValue('#ffffff');
    const nativeColor = page.getByTestId('AccountForm').locator('input[type="color"]');
    await expect(nativeColor).toHaveValue('#ffffff');
    await expect(nativeColor).toHaveCSS('outline-style', 'solid');
    await expect(nativeColor).toHaveCSS('outline-color', 'rgb(127, 127, 127)');
    await nativeColor.click({ trial: true });
    await expect(iconButton.locator('.circle')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

    const accountName = 'Everyday account';
    await nameInput.fill(accountName);
    await selectCurrency(page, 'RSD', currencyField);
    await page.screenshot({ path: testInfo.outputPath('account-default-white-390.png'), animations: 'disabled' });

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('body')).toHaveClass(/dark-mode/);
    await expect(iconButton.locator('svg')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await submitButton.click();
    const cardIcon = page.getByTestId('AccountCard').filter({ hasText: accountName }).locator('.account-icon');
    await expect(cardIcon).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(cardIcon.locator('svg')).toHaveCSS('color', 'rgb(0, 0, 0)');

    await openPathAsync(page, '/accounts/list');
    const listIcon = page.getByRole('button', { name: accountName, exact: true }).locator('.account-icon');
    await expect(listIcon).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(listIcon.locator('svg')).toHaveCSS('color', 'rgb(0, 0, 0)');
  });

  test('create new account', async ({ page }) => {
    await openPathAsync(page, '/accounts?action=create');

    const { form, nameInput, currencyField, iconButton, colorInput, submitButton, accountCardName } = getLocators(page);

    const accountName = 'Bank card';

    await nameInput.fill(accountName);
    await selectCurrency(page, 'USD', currencyField);
    await iconButton.click();
    const picker = page.getByTestId('AccountIconPicker');
    await picker.getByRole('button', { name: 'mdi:credit-card-outline', exact: true, includeHidden: true }).click();
    await expect(picker).toHaveCount(0);
    const iconBackground = iconButton.locator('.circle');
    await form.locator('input[type="color"]').fill('#f4bd87');
    await expect(iconBackground).toHaveCSS('background-color', 'rgb(244, 189, 135)');
    const selectedBackground = 'rgb(76, 164, 224)';
    await colorInput.fill('#4ca4e0');
    await expect(iconBackground).toHaveCSS('background-color', selectedBackground);
    await expect.soft(page).toHaveScreenshot('1-account-create-form-filled.png');
    await submitButton.click();

    await expect(form).toHaveCount(0);
    await expect(accountCardName.filter({ hasText: accountName })).toBeVisible();
    const cardIcon = page.getByTestId('AccountCard').filter({ hasText: accountName }).locator('.account-icon');
    await expect(cardIcon).toHaveCSS('background-color', selectedBackground);
    await expect.soft(page).toHaveScreenshot('2-account-created-card.png');

    await page.reload({ waitUntil: 'networkidle' });

    await expect(accountCardName.filter({ hasText: accountName })).toBeVisible();
    await expect(cardIcon).toHaveCSS('background-color', selectedBackground);
  });
});
