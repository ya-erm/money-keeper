import { expect, type Locator, type Page } from '@playwright/test';
import { SNAPSHOT_KEY_BY_STORAGE, type Snapshot } from '../src/lib/data/snapshot';

import { mockData } from './mock';

export async function openPathAsync(page: Page, path = '/accounts') {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  await expect(page.locator('#app-content')).not.toHaveAttribute('inert', '');
}

// Seed a fresh guest context before the app starts. Import/export scenarios still use the real UI.
export async function seedGuest(page: Page, data: string, participant?: string) {
  const snapshot: Partial<Snapshot> = JSON.parse(data);
  // Load the application DB schema once. A test can add to its initial fixture before navigating.
  if (page.url() === 'about:blank') {
    await page.route('/__seed', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }), {
      times: 1,
    });
    await page.goto('/__seed');
  }
  if (new URL(page.url()).pathname !== '/__seed') throw new Error('Seed fixtures before opening the app');
  await page.evaluate(
    async ({ snapshot, participant, stores }) => {
      const modulePath = '/src/lib/data/useDB.ts';
      const { useDB } = await import(modulePath);
      const db = await useDB();
      try {
        const tx = db.transaction([...Object.keys(stores), 'memberSettings', 'globalSettings'], 'readwrite');
        const owner = 'guest';
        for (const [name, key] of Object.entries(stores)) {
          for (const record of snapshot[key] ?? []) tx.objectStore(name).put({ ...record, owner });
        }
        const { walletsEnabled, knownPlaces } = snapshot;
        if (walletsEnabled !== undefined || knownPlaces) {
          tx.objectStore('memberSettings').put({ owner, walletsEnabled, knownPlaces });
        }
        if (participant)
          tx.objectStore('globalSettings').put({ id: 'global', selectedParticipants: { guest: participant } });
        await tx.done;
      } finally {
        db.close();
      }
    },
    { snapshot, participant, stores: SNAPSHOT_KEY_BY_STORAGE },
  );
}

export async function importMockDataAsync(page: Page, data = mockData) {
  await openPathAsync(page, '/settings/import-export');

  await page.getByTestId('ImportTextArea').fill(data);
  await page.getByTestId('ParseJsonButton').click();
  await page.getByTestId('AddToJournalButton').waitFor({ state: 'visible' });
  await page.getByTestId('AddToJournalButton').click();

  await page.getByTestId('ImportSuccessToast').waitFor({ state: 'visible' });
}

export async function selectCurrency(page: Page, code: string, field?: Locator) {
  if (field) await field.click();
  const picker = page.getByTestId('CurrencyPicker');
  await picker.locator('input[name=currency-search]').fill(code);
  await picker.locator(`[data-testid=CurrencyOption][data-code="${code}"]`).click();
  await expect(picker).not.toBeVisible();
}

/** Keyboard sorting starts after the toolbar transition has finished moving focusable controls. */
export async function moveSortItemUp(page: Page, listId: string, id: string) {
  const rows = page.getByTestId(listId).locator(':scope > li');
  const item = page.getByTestId(listId).locator(`:scope > li[data-id="${id}"]`);
  await expect(item).toHaveAttribute('tabindex', '0');
  await expect
    .poll(() =>
      page
        .getByTestId('SortingToolbar')
        .evaluate(
          (element) =>
            element.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running').length,
        ),
    )
    .toBe(0);
  await item.focus();
  await expect(item).toBeFocused();
  await item.press('Space');
  await item.press('ArrowUp');
  await expect(rows.first()).toHaveAttribute('data-id', id);
  await item.press('Space');
}
