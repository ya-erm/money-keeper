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

export { getIconForeground as getWalletIconForeground } from '#lib/iconForeground.js';
