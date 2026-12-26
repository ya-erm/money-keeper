import { getIconForeground } from './iconForeground.js';

export const DEFAULT_ACCOUNT_COLOR = '#ffffff';

// Preserve the light neutral circle for older accounts without a saved color.
export function getAccountIconBackground(background?: string) {
  const color = typeof background === 'string' ? background.trim() : '';
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) return color.replace(/[0-9a-f]/gi, '$&$&');
  if (/^white$/i.test(color)) return DEFAULT_ACCOUNT_COLOR;
  if (/^black$/i.test(color)) return '#000000';
  return '#f2f2f2';
}

export function getAccountIconForeground(background?: string) {
  return getIconForeground(getAccountIconBackground(background));
}
