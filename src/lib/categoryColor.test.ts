import { describe, expect, it } from 'vitest';
import { categoryForeground, categoryIconColors, categoryPalette } from './categoryColor';
import { relativeLuminance } from './iconForeground';

describe('category icon colors', () => {
  it('prefers white on saturated backgrounds and black on bright backgrounds', () => {
    expect(categoryForeground('#328bd8')).toBe('#ffffff');
    expect(categoryForeground('#8666d8')).toBe('#ffffff');
    expect(categoryForeground('#ffe36a')).toBe('#000000');
    expect(categoryIconColors('invalid').iconColor).toBeUndefined();
  });

  it('keeps the palette legible in either theme', () => {
    for (const color of [...categoryPalette, '#637385', '#ffffff', '#000000']) {
      const background = relativeLuminance(color);
      const foreground = relativeLuminance(categoryForeground(color));
      expect(
        (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05),
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
