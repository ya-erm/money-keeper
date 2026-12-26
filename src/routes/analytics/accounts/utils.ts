import type { Slice } from '../RingChart.svelte';
import type { AccountViewModel } from '#lib/data/interfaces.js';
import type { GroupSummary } from './interfaces';

export function countPreviousItems(groups: GroupSummary[], index: number) {
  return groups
    .slice(0, index)
    .map((g) => g.accountSummaries.length)
    .reduce((sum, x) => sum + x, 0);
}

export function accountChartSlices(
  groups: GroupSummary[],
  grouped: boolean,
  unassigned: string,
  isHidden: (account: AccountViewModel) => boolean,
): Slice[] {
  let number = 0;
  return groups.flatMap<Slice>((group) => {
    const children = group.accountSummaries.map(({ account, ratedBalance, color }) => ({
      id: account.id,
      name: account.name,
      shortLabel: String(++number),
      value: Math.max(0, ratedBalance),
      color,
      hidden: isHidden(account),
    }));
    if (!grouped) return children;
    // The parent and its accounts must cover the same angle, even with overdrafts.
    return [
      {
        id: `group:${group.groupId}`,
        name: group.group?.name ?? unassigned,
        value: children.reduce((sum, item) => sum + item.value, 0),
        color: group.group?.color ?? '#c4c6cc',
        hidden: children.some((item) => item.hidden),
        children,
      },
    ];
  });
}
