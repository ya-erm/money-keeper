<script lang="ts">
  import { accountsService, accountsStore } from '#lib/data/accounts.js';
  import type { Account } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import AccountSelector from '../../routes/transactions/form/AccountSelector.svelte';

  export let currency: string;
  export let accountId: string | null | undefined;
  export let name: string;
  export let testId: string;
  export let label: string;
  let selecting = false;

  $: matching = $accountsStore.filter((account) => !account.archived && account.currency === currency);
  $: if (accountId === undefined && matching.length === 1) accountId = matching[0].id;
  $: historicalAccount = [...$accountsStore, ...accountsService.deletedItems].find(
    (account) => account.id === accountId && account.currency === currency,
  );
  $: filter = accountFilter(currency, historicalAccount?.id);
  function accountFilter(code: string, selected?: string) {
    return (account: Account) => account.currency === code && (!account.archived || account.id === selected);
  }
</script>

{#if matching.length || historicalAccount}
  <AccountSelector
    {name}
    {testId}
    {label}
    bind:accountId
    bind:selecting
    historicalAccount={historicalAccount ?? null}
    accountFilter={filter}
  />
{:else}
  <small class="error">{$translate('wallets.no_distribution_account', { values: { currency } })}</small>
{/if}

<style>
  .error {
    color: var(--red-color);
  }
</style>
