import { derived } from 'svelte/store';
import { categoriesStore } from './data/categories.js';
import { settingsStore } from './data/settings.js';
import { categoryColor, categoryColorAt, categoryIconColors } from './categoryColor.js';

// The chart always has colors. Other screens opt into the same colors on this device.
export const categoryIconColorsStore = derived([categoriesStore, settingsStore], ([categories, settings]) => {
  if (!settings.showCategoryColors) return undefined;
  return new Map(
    categories.map(({ id, color }, index) => [id, categoryIconColors(categoryColor(color) ?? categoryColorAt(index))]),
  );
});
