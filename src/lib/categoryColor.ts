import type { Category } from './data/interfaces.js';
import { getIconForeground } from './iconForeground.js';

export const categoryPalette = [
  '#328bd8',
  '#11a58e',
  '#ed8b36',
  '#8666d8',
  '#df5576',
  '#4793a3',
  '#6276d5',
  '#d6a22b',
  '#76a944',
  '#bc5db3',
];

export function categoryColor(color?: string) {
  return typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color) ? color.toLowerCase() : undefined;
}

export function categoryIconColors(color?: string) {
  const backgroundColor = categoryColor(color);
  return { backgroundColor, iconColor: backgroundColor ? getIconForeground(backgroundColor) : undefined };
}

export function automaticCategoryColor(categories: Category[], id?: string) {
  const index = id ? categories.findIndex((category) => category.id === id) : categories.length;
  return categoryPalette[Math.max(0, index) % categoryPalette.length];
}
