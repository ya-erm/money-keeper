<script lang="ts">
  import { getAccountIconBackground, getAccountIconForeground } from '#lib/accountIconColor.js';
  import type { Account, AccountViewModel, CurrencyRate } from '#lib/data/interfaces.js';
  import { settingsStore } from '#lib/data/index.js';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { formatMoney, isBalanceHidden } from '#lib/utils/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';

  import AccountProductSummary from '../AccountProductSummary.svelte';

  export let account: AccountViewModel;
  export let balance: number | null = null;
  export let currencyRate: CurrencyRate | null = null;
  export let draggable = false;
  export let flat = false;

  export let onClick: (account: Account) => void = () => {};

  const rate = currencyRate?.cur1 === account.currency ? currencyRate.rate : 1 / (currencyRate?.rate ?? 1);
  const otherCurrency = currencyRate?.cur1 === account.currency ? currencyRate.cur2 : currencyRate?.cur1;

  const handleClick = () => {
    if (draggable) {
      return;
    }
    onClick(account);
  };

  $: balancesHidden = isBalanceHidden($settingsStore, account, $localAccountBalancesHidden);
</script>

<button
  type="button"
  data-id={account.id}
  aria-label={account.name}
  id={`account-list-item ${account.id}`}
  class="flex items-center justify-between"
  class:flat
  class:draggable
  on:click={handleClick}
>
  <div class="drag-zone" class:drag-zone-hidden={!draggable}>
    <Icon name="mdi:drag" />
  </div>
  <div class="account-info flex items-center gap-0.5">
    <div class="account-icon" style:background={getAccountIconBackground(account.color)}>
      <Icon
        name={account.icon ?? 'mdi:credit-card-outline'}
        color={getAccountIconForeground(account.color)}
        padding={0.5}
      />
    </div>
    <div class="account-details flex-col items-start gap-0.25">
      <div class="account-name text-ellipsis-all">{account.name}</div>
      {#if account.product}<AccountProductSummary product={account.product} compact />{/if}
      {#if account.tags.length > 0}
        <div class="account-tags text-ellipsis-all">{account.tags.map((t) => `#${t.name}`).join(' ')}</div>
      {/if}
    </div>
  </div>
  <div class="flex gap-0.25 items-center">
    <div class="flex-col items-end gap-0.25">
      <div class="money-value flex gap-0.5">
        {#if balancesHidden}
          <HiddenMoney currency={account.currency} />
        {:else}
          {formatMoney(balance ?? 0, { currency: account.currency })}
        {/if}
      </div>
      {#if currencyRate && balance !== null}
        <div class="other-money-value">
          {#if balancesHidden}
            <HiddenMoney currency={otherCurrency} size="sm" />
          {:else}
            {formatMoney(balance * rate, { currency: otherCurrency })}
          {/if}
        </div>
      {/if}
    </div>
    <slot name="end" />
  </div>
</button>

<style>
  button {
    padding: 0.5rem;
    font-size: 1rem;
    border-radius: 1rem;
    background-color: var(--header-background-color);
    color: var(--primary-text-color);
    cursor: pointer;
    border: 1px solid var(--border-color);
    width: 100%;
    transition: box-shadow 0.2s ease-in-out;
    overflow: hidden;
  }
  button.flat {
    background: transparent;
    border: 0;
    border-radius: 0;
  }
  @media (hover: hover) {
    button.flat:hover {
      background: var(--hover-background-color);
    }
    button:not(.flat):hover {
      box-shadow: 0.25rem 0.25rem 0.5rem 0 rgba(0, 0, 0, 0.1);
    }
  }
  button.draggable {
    cursor: grab;
  }
  .drag-zone {
    pointer-events: auto;
    justify-content: flex-start;
    color: var(--secondary-text-color);
    transition:
      width 0.5s,
      margin-right 0.5s;
    width: 2.5rem;
  }
  .drag-zone-hidden {
    width: 0;
  }
  .account-info,
  .account-details {
    flex: 1;
    min-width: 0;
  }
  .account-info {
    margin-right: 0.5rem;
  }
  .account-icon {
    border-radius: 100%;
  }
  .account-name {
    font-size: 1rem;
  }
  .account-tags {
    font-size: 0.9rem;
    color: var(--secondary-text-color);
  }
  .money-value {
    font-size: 1rem;
  }
  .other-money-value {
    font-size: 0.9rem;
    color: var(--secondary-text-color);
  }
</style>
