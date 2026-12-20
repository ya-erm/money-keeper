<script lang="ts">
  import ChartSwitch from '../ChartSwitch.svelte';
  import RingChart from '../RingChart.svelte';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import { analyticsBalancesVisibilityMode } from '../store';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';

  import {
    accountsStore,
    settingsStore,
    currencyRatesStore,
    groupingsStore,
    memberSettingsStore,
    membersService,
  } from '#lib/data/index.js';
  import type { AccountViewModel, Grouping } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Button from '@ya-erm/svelte-ui/Button';

  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { findRate, hasHiddenBalanceAccount } from '#lib/utils/index.js';

  import AccountsTableTable from './AccountsAnalyticsTable.svelte';
  import AddGroupingButton from './groupings/AddGroupingButton.svelte';
  import { getAccountIconForeground } from '#lib/accountIconColor.js';
  import EditGroupForm from './groupings/edit/EditGroupForm.svelte';
  import { accountGroups, newGrouping, resolveGrouping } from './groupings/model';
  import GroupingList from './groupings/GroupingList.svelte';
  import type { AccountSummary, GroupSummary } from './interfaces';
  import { accountBalances, hideZeroBalanceAccounts } from './store';
  import { countPreviousItems } from './utils';

  $: currencyRates = $currencyRatesStore ?? [];
  $: accounts = $accountsStore ?? [];
  $: groupings = $groupingsStore ?? [];
  $: settings = $memberSettingsStore;

  $: mainCurrency = settings?.currency ?? 'USD';

  $: findRateFn = (currency: string) => findRate(currencyRates, mainCurrency, currency);

  const colors = ['#fd7f6f', '#7eb0d5', '#b2e061', '#bd7ebe', '#ffb55a', '#ffee65', '#beb9db', '#fdcce5', '#8bd3c7'];

  // Dictionary of account summaries keyed by account.id
  $: accountSummaries = accounts.reduce((acc: Record<string, AccountSummary>, account: AccountViewModel, i) => {
    const balance = $accountBalances.get(account.id) ?? 0;
    // skip zero-balance accounts
    if ($hideZeroBalanceAccounts && Number(balance.toFixed(8)) === 0) {
      return acc;
    }
    acc[account.id] = {
      account,
      balance,
      ratedBalance: findRateFn(account.currency) * balance,
      color: account.color ?? colors[i % colors.length],
    };
    return acc;
  }, {});

  $: totalBalance = Object.values(accountSummaries).reduce((sum, item) => sum + item.ratedBalance, 0);

  $: grouping = resolveGrouping(settings?.groupingId, groupings, accounts, $translate, settings?.automaticGroupColors);
  $: assigned = accountGroups(grouping?.groups);
  let editing: Grouping | null = null;
  let canSave = false;

  let groupingSelecting = false;

  const handleGroupingSelect = async (groupingId: string | null) => {
    await membersService.updateSettings({ groupingId });
    selectedId = null;
    editing = null;
    groupingSelecting = false;
  };

  // Account summaries sorted by percentages
  $: sortedItems = Object.values(accountSummaries)
    .map((item) => ({
      ...item,
      percentages: totalBalance ? (100 * item.ratedBalance) / totalBalance : 0,
      group: assigned.get(item.account.id),
    }))
    .sort((a, b) => b.percentages - a.percentages);

  // Dictionary of grouped summaries keyed by groupId
  $: groupSummaries = sortedItems.reduce(
    (acc: Record<string, GroupSummary>, item) => {
      const groupId = item.group?.id ?? '';
      if (!acc[groupId]) {
        acc[groupId] = {
          groupId,
          group: item.group,
          accountSummaries: [],
          ratedBalance: 0,
          percentages: 0,
        };
      }
      acc[groupId].ratedBalance += item.ratedBalance;
      acc[groupId].percentages += item.percentages;
      acc[groupId].accountSummaries.push(item);
      return acc;
    },
    Object.create(null) as Record<string, GroupSummary>,
  );

  $: sortedGroupSummaries = Object.values(groupSummaries).sort((a, b) => b.percentages - a.percentages);
  let circular = false;
  let selectedId: string | null = null;
  $: slices = circular
    ? (grouping
        ? sortedGroupSummaries.map((g) => ({
            id: g.groupId,
            name: g.group?.name ?? $translate('analytics.groupings.unassigned'),
            shortLabel: g.group?.name && g.group.name.length <= 3 ? g.group.name : undefined,
            value: g.ratedBalance,
            color: g.group?.color ?? '#c4c6cc',
            accounts: g.accountSummaries.map((item) => item.account),
          }))
        : sortedItems.map((item, index) => ({
            shortLabel: String(index + 1),
            id: item.account.id,
            name: item.account.name,
            value: item.ratedBalance,
            color: item.color,
            accounts: [item.account],
          }))
      ).map((item) => ({
        ...item,
        hidden:
          $analyticsBalancesVisibilityMode === 'hide' ||
          ($analyticsBalancesVisibilityMode !== 'show' &&
            hasHiddenBalanceAccount($settingsStore, item.accounts, $localAccountBalancesHidden)),
      }))
    : [];
  $: hasNegative = slices.some((item) => item.value < 0);
</script>

<ChartSwitch
  {circular}
  onChange={(value) => {
    circular = value;
    selectedId = null;
  }}
/>
{#if circular}
  <div class="account-ring">
    <RingChart
      items={slices}
      label={$translate(hasNegative ? 'analytics.positive' : 'analytics.accounts.total')}
      currency={mainCurrency}
      {selectedId}
      onSelect={(id) => (selectedId = id)}
    />
    {#if hasNegative}<p>{$translate('analytics.positive_note')}</p>{:else if !slices.some((item) => item.value > 0)}<p>
        {$translate('analytics.cards.accounts.no_balances')}
      </p>{/if}
  </div>
{:else}
  {#if grouping}
    <div class="flex chart">
      {#each sortedGroupSummaries as { group, groupId, percentages } (groupId)}
        <div
          class="flex-center"
          style:width={`${Math.max(0, percentages)}%`}
          style:background={group?.color ?? '#c4c6cc'}
          style:color={getAccountIconForeground(group?.color)}
        >
          <span class="chart-label">{group?.name ?? $translate('analytics.groupings.unassigned')}</span>
        </div>
      {/each}
    </div>
  {/if}

  <div class="flex chart">
    {#each sortedGroupSummaries as { groupId, accountSummaries }, i (groupId)}
      {#each accountSummaries as item, j (item.account.id)}
        <div
          class="flex-center"
          style:width={`${Math.max(0, item.percentages)}%`}
          style:background={item.color}
          style:color={getAccountIconForeground(item.color)}
        >
          {countPreviousItems(sortedGroupSummaries, i) + j + 1}
        </div>
      {/each}
    {/each}
  </div>
{/if}
<AccountsTableTable {selectedId} grouped={!!grouping} groups={sortedGroupSummaries} {totalBalance} />

<div class="options flex-col">
  <div class="grouping-control">
    <span>{$translate('analytics.accounts.grouping')}</span>
    <Button appearance="link" underlined={false} testId="SelectGrouping" onClick={() => (groupingSelecting = true)}>
      <span class="text-ellipsis">{grouping?.name ?? $translate('analytics.accounts.grouping.not_selected')}</span>
      <Icon name="mdi:chevron-down" size={1.2} />
    </Button>
  </div>

  <Checkbox
    checked={$hideZeroBalanceAccounts}
    onChange={(value) => hideZeroBalanceAccounts.set(value)}
    label={$translate('analytics.accounts.hide_zero_balance_accounts')}
  />
</div>

<SubScreen
  visible={groupingSelecting}
  title={$translate('analytics.accounts.grouping.select_grouping')}
  onBack={() => (groupingSelecting = false)}
  rightSlot={AddGroupingButton}
  rightSlotProps={{
    onClick: () => (editing = newGrouping()),
  }}
  testId="GroupingPicker"
>
  <GroupingList
    selectedId={grouping?.id ?? null}
    onSelect={handleGroupingSelect}
    onEdit={(value) => (editing = value)}
  />
</SubScreen>
<SubScreen
  visible={!!editing}
  title={$translate(editing?.name ? 'analytics.groupings.edit' : 'analytics.groupings.new_grouping')}
  onBack={() => (editing = null)}
  rightSlot={Button}
  rightSlotProps={{
    text: $translate('common.done'),
    appearance: 'transparent',
    type: 'submit',
    form: 'grouping-editor',
    disabled: !canSave,
  }}
  testId="GroupingEditor"
>
  {#if editing}<EditGroupForm bind:canSave grouping={editing} onSave={(value) => handleGroupingSelect(value.id)} />{/if}
</SubScreen>

<style>
  .account-ring {
    margin: 1rem 1rem 0;
  }
  .account-ring p {
    font-size: 0.875rem;
    text-align: center;
    color: var(--secondary-text-color);
    margin: 0.4rem 0;
  }

  .options {
    padding: 0 1rem 1rem;
    gap: 0.5rem;
  }
  .grouping-control {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 44px;
  }
  .grouping-control :global(button) {
    min-height: 44px;
  }
  .chart-label {
    overflow: hidden;
    text-overflow: clip;
    max-width: 100%;
  }
  .chart > div {
    min-width: 0;
    overflow: hidden;
    font-size: 0.8rem;
    white-space: nowrap;
  }
</style>
