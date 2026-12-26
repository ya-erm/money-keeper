<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { getAccountIconBackground, getAccountIconForeground } from '#lib/accountIconColor.js';
  import type { Account, Group } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import { settingsStore } from '#lib/data/index.js';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { formatMoney, isBalanceHidden } from '#lib/utils/index.js';
  import { analyticsBalancesVisibilityMode } from '../../../store';
  import { accountBalances } from '../../store';
  export let account: Account;
  export let groups: Group[];
  export let group: Group | undefined;
  export let onAssign: (id: string, groupId: string) => void;
  $: hidden =
    $analyticsBalancesVisibilityMode === 'hide' ||
    ($analyticsBalancesVisibilityMode !== 'show' &&
      isBalanceHidden($settingsStore, account, $localAccountBalancesHidden));
</script>

<label class="row" data-testId="GroupingAccount">
  <span class="icon" style:background={getAccountIconBackground(account.color)}>
    <Icon
      name={account.icon || 'mdi:credit-card-outline'}
      color={getAccountIconForeground(account.color)}
      size={1.15}
    />
  </span>
  <span class="account">
    <span class="text-ellipsis-all">{account.name}</span>
    <small>
      {#if hidden}
        <HiddenMoney currency={account.currency} size="sm" />
      {:else}
        {formatMoney($accountBalances.get(account.id) ?? 0, { currency: account.currency })}
      {/if}
      {#if account.archived}<span> · {$translate('accounts.archived')}</span>{/if}
    </small>
  </span>
  <span class="selection" class:empty={!group}>
    <span class="dot" style:background={group?.color}></span>
    <span class="text-ellipsis"
      >{group
        ? group.name.trim() ||
          $translate('analytics.groupings.group_number', { values: { number: groups.indexOf(group) + 1 } })
        : $translate('analytics.groupings.unassigned')}</span
    >
    <select
      aria-label={`${account.name} · ${account.currency}`}
      value={group?.id ?? ''}
      on:change={(e) => onAssign(account.id, e.currentTarget.value)}
    >
      <option value="">{$translate('analytics.groupings.unassigned')}</option>
      {#each groups as option, i (option.id)}
        <option value={option.id}
          >{option.name.trim() || $translate('analytics.groupings.group_number', { values: { number: i + 1 } })}</option
        >
      {/each}
    </select>
    <Icon name="mdi:chevron-down" size={1.1} />
  </span>
</label>

<style>
  .row,
  .selection,
  .icon {
    display: flex;
    align-items: center;
  }
  .row {
    position: relative;
    min-height: 3.25rem;
    gap: 0.5rem;
    cursor: pointer;
  }
  .row:not(:first-child) {
    border-top: 1px solid var(--border-color);
  }
  .icon {
    justify-content: center;
    width: 2rem;
    height: 2rem;
    flex: none;
    border-radius: 50%;
  }
  .account {
    min-width: 0;
    flex: 1;
  }
  small {
    overflow-wrap: anywhere;
  }
  small,
  .empty {
    color: var(--secondary-text-color);
  }
  .selection {
    font-size: 0.9rem;
    max-width: 47%;
    gap: 0.375rem;
    min-width: 0;
  }
  .dot {
    width: 0.625rem;
    height: 0.625rem;
    flex: none;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px #0001;
  }
  .empty .dot {
    border: 1px solid var(--border-color);
  }
  select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    font-size: 1rem;
  }
  .row:has(select:focus-visible) {
    outline: 2px solid var(--active-color);
  }
</style>
