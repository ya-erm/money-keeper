import type { Category } from './data/interfaces.js';
import { relativeLuminance } from './iconForeground.js';

// Keep related shades together in the picker. Each row moves through one family.
export const categoryPalette = [
  ['#b98112', '#d37226', '#d45d40', '#d34b52', '#df5576', '#be4475'],
  ['#ad509c', '#9155b5', '#8666d8', '#655dca', '#566fc5', '#328bd8'],
  ['#2686ac', '#168b95', '#129684', '#32945e', '#5d8e40', '#85872c'],
  ['#a26d48', '#976160', '#835a79', '#625b7d', '#637385', '#426978'],
].flat();

// Alternate color families for adjacent categories on the chart.
const chartOrder = [11, 14, 1, 8, 4, 12, 10, 0, 16, 6, 3, 23, 15, 7, 18, 13, 5, 17, 9, 2, 22, 20, 19, 21];

export function categoryColorAt(index: number) {
  return categoryPalette[chartOrder[Math.max(0, index) % chartOrder.length]];
}

export function categoryColor(color?: string) {
  return typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color) ? color.toLowerCase() : undefined;
}

// Prefer white when the icon still has at least 3:1 contrast against its circle.
export function categoryForeground(background: string) {
  return relativeLuminance(background) <= 0.3 ? '#ffffff' : '#000000';
}

export function categoryIconColors(color?: string) {
  const backgroundColor = categoryColor(color);
  return { backgroundColor, iconColor: backgroundColor ? categoryForeground(backgroundColor) : undefined };
}

export function automaticCategoryColor(categories: Category[], id?: string) {
  const index = id ? categories.findIndex((category) => category.id === id) : categories.length;
  return categoryColorAt(index);
}
