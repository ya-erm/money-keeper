import type { VirtualWallet } from '#lib/data/interfaces.js';

const defaultColors = ['#247fc1', '#aa2cc3', '#148059', '#b55219', '#cc3562', '#564bc1', '#128483', '#926719'];
export const walletColorPattern = '#[0-9a-fA-F]{6}';
const validColor = new RegExp(`^${walletColorPattern}$`);

export function getWalletColor({ id, color }: Pick<VirtualWallet, 'id' | 'color'>): string {
  if (color && validColor.test(color)) return color.toLowerCase();

  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return defaultColors[(hash >>> 0) % defaultColors.length];
}

export function getWalletIconForeground(background: string): string {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(background.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '#000000' : '#ffffff';
}
