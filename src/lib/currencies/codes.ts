/** ISO currencies and custom tickers such as USDT or 1INCH. */
export function isCurrencyCode(value: string) {
  return /^[A-Za-z0-9]{2,12}$/.test(value) && /[A-Za-z]/.test(value);
}
