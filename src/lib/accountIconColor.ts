export const DEFAULT_ACCOUNT_COLOR = '#ffffff';

export function getAccountIconForeground(background: string | undefined) {
  return typeof background === 'string' && /^(#fff(?:fff)?|white)$/i.test(background.trim()) ? '#000000' : undefined;
}
