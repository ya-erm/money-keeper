import type { CurrencyRate, WalletSavingsGoal } from '../data/interfaces';
import { fromMinor, isValidMoney, toMinor } from '../debts/calculations';
import { isCurrencyCode } from '../currencies/codes';

export function isValidSavingsGoal(goal: WalletSavingsGoal): boolean {
  if (!isCurrencyCode(goal.currency) || !isValidMoney(goal.amount, goal.currency) || goal.amount <= 0) return false;
  if (goal.targetDate === undefined) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate)) return false;
  const date = new Date(`${goal.targetDate}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === goal.targetDate;
}

/** Only explicitly saved rates are used; a missing rate never silently becomes zero. */
export function savingsConversionRate(rates: CurrencyRate[], source: string, target: string): number | null {
  if (source === target) return 1;
  const edges = new Map<string, Map<string, number>>();
  function add(from: string, to: string, rate: number) {
    let outgoing = edges.get(from);
    if (!outgoing) {
      outgoing = new Map();
      edges.set(from, outgoing);
    }
    // Match the existing currency lookup: the first saved pair takes precedence.
    if (!outgoing.has(to)) outgoing.set(to, rate);
  }
  for (const rate of rates) {
    if (rate.deleted || !Number.isFinite(rate.rate) || rate.rate <= 0) continue;
    add(rate.cur1, rate.cur2, rate.rate);
    add(rate.cur2, rate.cur1, 1 / rate.rate);
  }
  const queue = [{ currency: source, rate: 1 }];
  const visited = new Set([source]);
  for (let i = 0; i < queue.length; i++) {
    for (const [currency, rate] of edges.get(queue[i].currency) ?? []) {
      const converted = queue[i].rate * rate;
      if (!Number.isFinite(converted) || converted <= 0) continue;
      if (currency === target) return converted;
      if (!visited.has(currency)) {
        visited.add(currency);
        queue.push({ currency, rate: converted });
      }
    }
  }
  return null;
}

export function savingsGoalProgress(
  goal: WalletSavingsGoal,
  balances: { currency: string; amount: number }[],
  rates: CurrencyRate[],
) {
  if (!isValidSavingsGoal(goal)) return null;
  let converted = 0;
  const missing = new Set<string>();
  for (const balance of balances) {
    if (balance.amount === 0) continue;
    const rate = savingsConversionRate(rates, balance.currency, goal.currency);
    if (rate === null || !Number.isFinite(balance.amount) || !Number.isFinite(balance.amount * rate))
      missing.add(balance.currency);
    else converted += balance.amount * rate;
  }
  const savedMinor = toMinor(converted, goal.currency);
  if (!Number.isSafeInteger(savedMinor)) return null;
  const targetMinor = toMinor(goal.amount, goal.currency);
  return {
    saved: fromMinor(savedMinor, goal.currency),
    remaining: fromMinor(Math.max(0, targetMinor - savedMinor), goal.currency),
    percent: missing.size
      ? null
      : Math.max(0, Math.min(100, Number((BigInt(savedMinor) * 100n) / BigInt(targetMinor)))),
    reached: !missing.size && savedMinor >= targetMinor,
    missingCurrencies: Array.from(missing).sort(),
  };
}
