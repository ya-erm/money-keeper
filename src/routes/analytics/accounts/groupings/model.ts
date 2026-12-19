import { v4 as uuid } from 'uuid';
import { accountTypes } from '#lib/data/accountProduct.js';
import type { Account, Group, Grouping } from '#lib/data/interfaces.js';
import type { MessageFormatter } from '#lib/translate/types.js';

export const automaticModes = [
  { id: 'auto:currency', label: 'analytics.groupings.by_currency', icon: 'mdi:cash-multiple' },
  { id: 'auto:type', label: 'analytics.groupings.by_type', icon: 'mdi:shape-outline' },
] as const;

export type AutomaticModeId = (typeof automaticModes)[number]['id'];

const colors = ['#89bdf0', '#f4bd87', '#85ceaf', '#c5a2e8', '#f09da8', '#84cfd6', '#e6ce70', '#b5ce8b', '#e2aed0'];
export const groupColor = (index: number) => colors[index % colors.length];

export function validGroupColor(color?: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : undefined;
}

export function newGrouping(): Grouping {
  return { id: uuid(), name: '', groups: [{ id: uuid(), name: '', color: groupColor(0), accountIds: [] }] };
}

// Match the original analytics rule for old groupings with overlapping assignments.
export function accountGroups(groups: Group[] = []) {
  const byAccount = new Map<string, Group>();
  for (const group of groups) {
    for (const id of group.accountIds ?? []) {
      if (!byAccount.has(id)) byAccount.set(id, group);
    }
  }
  return byAccount;
}

export function uniqueGroups(groups: Group[]) {
  const seen = new Set<string>();
  return groups.map((group) => ({
    ...group,
    accountIds: (group.accountIds ?? []).filter((id) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    }),
  }));
}

export function assignAccount(groups: Group[], accountId: string, groupId: string) {
  return groups.map((group) => {
    const ids = (group.accountIds ?? []).filter((id) => id !== accountId);
    return { ...group, accountIds: group.id === groupId ? [...ids, accountId] : ids };
  });
}

// Derived only. Never write these groups or their translated names to the journal.
export function resolveGrouping(
  id: string | null | undefined,
  manual: Grouping[],
  accounts: Account[],
  t: MessageFormatter,
  overrides: Record<string, string> = {},
): Grouping | null {
  const mode = automaticModes.find((option) => option.id === id);
  if (!mode) return manual.find((grouping) => grouping.id === id) ?? null;

  const groups = new Map<string, Group & { accountIds: string[] }>();
  for (const account of accounts) {
    const type = account.product?.type;
    const currency = mode.id === 'auto:currency';
    const key = currency ? account.currency : type && accountTypes.includes(type) ? type : '';
    let group = groups.get(key);
    if (!group) {
      const name = currency
        ? account.currency
        : key && type
          ? t(`accounts.type.${type}`)
          : t('analytics.groupings.no_type');
      const groupId = `${mode.id}:${key}`;
      group = {
        id: groupId,
        name,
        color: validGroupColor(overrides[groupId]) ?? (key ? groupColor(groups.size) : '#c4c6cc'),
        accountIds: [],
      };
      groups.set(key, group);
    }
    group.accountIds.push(account.id);
  }
  return { id: mode.id, name: t(mode.label), groups: [...groups.values()] };
}
