import { describe, expect, it } from 'vitest';
import { categoryColorAt, categoryForeground, categoryIconColors, categoryPalette } from './categoryColor';
import { relativeLuminance } from './iconForeground';

describe('category icon colors', () => {
  it('prefers white on saturated backgrounds and black on bright backgrounds', () => {
    expect(categoryForeground('#328bd8')).toBe('#ffffff');
    expect(categoryForeground('#8666d8')).toBe('#ffffff');
    expect(categoryForeground('#ffe36a')).toBe('#000000');
    expect(categoryIconColors('invalid').iconColor).toBeUndefined();
  });

  it('offers 24 distinct white-icon colors in both the picker and automatic chart palette', () => {
    expect(new Set(categoryPalette).size).toBe(24);
    expect(new Set(categoryPalette.map((_, i) => categoryColorAt(i)))).toEqual(new Set(categoryPalette));
    for (const color of categoryPalette) {
      expect(categoryForeground(color)).toBe('#ffffff');
      const background = relativeLuminance(color);
      const foreground = relativeLuminance(categoryForeground(color));
      expect(
        (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05),
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
