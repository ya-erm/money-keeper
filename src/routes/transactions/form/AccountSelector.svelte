<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import InputLabel from '@ya-erm/svelte-ui/InputLabel';

  import { accountsStore, currencyRatesStore, memberSettingsStore, operationsStore } from '#lib/data/index.js';
  import type { Account, AccountViewModel } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { calculateBalance, findCurrencyRate, groupBySelector } from '#lib/utils/index.js';

  import AccountList from '../../accounts/list/AccountList.svelte';
  import AccountListItem from '../../accounts/list/AccountListItem.svelte';

  export let optional = false;
  export let historicalAccount: Account | null = null;
  export let name = 'accountId';
  export let testId: string = 'AccountSelect';
  export let label: string = $translate('transactions.account');
  export let accountId: string | null | undefined;
  export let selecting: boolean;
  export let accountFilter: ((account: AccountViewModel) => boolean) | null = null;

  $: accounts = $accountsStore.filter((account) => !accountFilter || accountFilter(account));
  $: currencyRates = $currencyRatesStore;
  $: settings = $memberSettingsStore;

  $: account =
    accounts.find(({ id }) => id === accountId) ??
    (historicalAccount && historicalAccount.id === accountId ? { ...historicalAccount, tags: [] } : undefined);
  $: operationsByAccount = groupBySelector($operationsStore, (t) => t.account.id);

  const openPortal = () => {
    selecting = true;
  };

  const selectAccount = ({ id }: { id: string }) => {
    accountId = id;
    selecting = false;
  };
</script>

<label for={`account-list-item ${accountId}`} class="flex-col gap-0.5" data-testId={testId}>
  <InputLabel text={label} {optional} translate={$translate} />
  <input {name} value={accountId} class="hidden" readonly required={!optional} />

  {#if account}
    <AccountListItem
      {account}
      onClick={openPortal}
      currencyRate={findCurrencyRate(currencyRates, settings?.currency, account.currency)}
      balance={calculateBalance(operationsByAccount[account.id] ?? [])}
    >
      <Icon slot="end" name="mdi:chevron-right" />
    </AccountListItem>
  {:else}
    <button class="select-account-button flex gap-0.5 items-center" type="button" on:click={openPortal}>
      <div class="account-icon">
        <Icon name="material-symbols:question-mark" padding={0.5} />
      </div>
      <span class="flex-grow text-left">{$translate('transactions.select_account')}</span>
      <Icon name="mdi:chevron-right" />
    </button>
  {/if}
</label>

<SubScreen
  visible={selecting}
  title={$translate('transactions.select_account')}
  onBack={() => (selecting = false)}
  testId={`${testId}.Portal`}
>
  <AccountList {accounts} onClick={selectAccount} />
</SubScreen>

<style>
  .select-account-button {
    padding: 0.5rem;
    font-size: 1rem;
    border-radius: 1rem;
    background-color: var(--header-background-color);
    color: var(--primary-text-color);
    cursor: pointer;
    border: 1px solid var(--border-color);
    width: 100%;
    transition: box-shadow 0.2s ease-in-out;
  }
  @media (hover: hover) {
    .select-account-button:hover {
      box-shadow: 0.25rem 0.25rem 0.5rem 0 rgba(0, 0, 0, 0.1);
      opacity: 0.9;
    }
  }
  .account-icon {
    border-radius: 100%;
    background-color: var(--background-color);
  }
</style>
