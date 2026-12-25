<script lang="ts">
  import { getAccountIconBackground, getAccountIconForeground } from '#lib/accountIconColor.js';
  import type { AccountViewModel, CurrencyRate } from '#lib/data/interfaces.js';
  import { settingsStore } from '#lib/data/index.js';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import { translate } from '#lib/translate/index.js';
  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { formatMoney, isBalanceHidden } from '#lib/utils/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';

  import AccountProductDetails from './AccountProductDetails.svelte';
  import AccountProductSummary from './AccountProductSummary.svelte';
  import AccountOptionsModal from './AccountOptionsModal.svelte';

  export let account: AccountViewModel;
  export let balance: number | null = null;
  export let currencyRate: CurrencyRate | null = null;

  export let onEdit: (account: AccountViewModel) => void;

  const rate = currencyRate?.cur1 === account.currency ? currencyRate.rate : 1 / (currencyRate?.rate ?? 1);
  const otherCurrency = currencyRate?.cur1 === account.currency ? currencyRate.cur2 : currencyRate?.cur1;

  const handleEdit = () => {
    onEdit?.(account);
  };

  const handleOpenOptions = () => {
    showAdditionalOptions = true;
  };

  $: balancesHidden = isBalanceHidden($settingsStore, account, $localAccountBalancesHidden);

  const handleToggleBalanceVisibility = () => {
    localAccountBalancesHidden.update((value) => ({ ...value, [account.id]: !balancesHidden }));
  };

  let showAdditionalOptions = false;
</script>

<div
  class="w-full h-full p-1 flex-col items-center justify-between"
  class:with-product={!!account.product}
  data-testId="AccountCard"
>
  <div class="card-header w-full flex items-center gap-0.5">
    <div
      class="account-icon flex items-center justify-center"
      style:background={getAccountIconBackground(account.color)}
    >
      <Icon
        name={account.icon || 'mdi:briefcase-outline'}
        color={getAccountIconForeground(account.color)}
        padding={0.5}
      />
    </div>
    <div class="account-info flex-grow">
      <div class="text-ellipsis-all" data-testId="AccountName">
        {#if account.archived}
          <span class="archived" title={$translate('accounts.archived')}>
            <Icon name="ri:archive-line" size={1} />
          </span>
        {/if}
        <span>{account.name}</span>
      </div>
      {#if account.product}<AccountProductSummary product={account.product} />{/if}
      {#if account.tags.length}
        <div class="account-tags" class:text-ellipsis-all={!!account.product}>
          {account.tags.map((t) => `#${t.name}`).join(' ')}
        </div>
      {/if}
    </div>
    <Button appearance="link" color="white" onClick={handleOpenOptions} title={$translate('common.additional_options')}>
      <Icon name="mdi:dots-vertical" padding={0.5} />
    </Button>
  </div>
  <button
    type="button"
    class="balance-toggle flex-col items-center gap-0.25"
    data-testId="AccountBalanceToggle"
    aria-label={$translate(balancesHidden ? 'accounts.show_balance' : 'accounts.hide_balance')}
    title={$translate(balancesHidden ? 'accounts.show_balance' : 'accounts.hide_balance')}
    on:click={handleToggleBalanceVisibility}
  >
    <span class="money-value">
      {#if balancesHidden}
        <HiddenMoney currency={account.currency} size="lg" />
      {:else}
        {formatMoney(balance ?? 0, { currency: account.currency })}
      {/if}
    </span>
    {#if currencyRate && balance !== null}
      <span class="other-money-value">
        {#if balancesHidden}
          <HiddenMoney currency={otherCurrency} size="sm" />
        {:else}
          {formatMoney(balance * rate, { currency: otherCurrency })}
        {/if}
      </span>
    {/if}
  </button>
  <div class="flex footer items-center w-full">
    {#if account.product}
      <AccountProductDetails
        product={account.product}
        balance={balancesHidden ? null : balance}
        currency={account.currency}
      />
    {/if}
  </div>
</div>

{#if showAdditionalOptions}
  <AccountOptionsModal bind:opened={showAdditionalOptions} {account} {balance} onEdit={handleEdit} />
{/if}

<style>
  .with-product {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 1fr auto 1fr;
    justify-items: center;
  }
  .card-header {
    align-self: start;
  }
  .account-info {
    min-width: 0;
  }
  .with-product .account-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .with-product .account-info:has(.account-tags) {
    gap: 0.125rem;
  }
  .balance-toggle {
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    border-radius: 0.25rem;
  }
  .balance-toggle:focus-visible {
    outline: 2px solid var(--active-color);
    outline-offset: 0.25rem;
  }
  .archived {
    font-size: 0.9rem;
    opacity: 0.5;
  }
  .account-icon {
    flex-shrink: 0;
    border-radius: 100%;
  }
  .account-tags {
    font-size: 0.9rem;
    color: var(--secondary-text-color);
  }
  .money-value {
    font-size: 1.2rem;
  }
  .other-money-value {
    font-size: 1rem;
    color: var(--secondary-text-color);
  }
  .footer {
    align-self: end;
    min-height: 2.5rem;
  }
</style>
