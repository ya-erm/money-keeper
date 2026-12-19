<script lang="ts">
  import dayjs from 'dayjs';

  import { page } from '#lib/page.js';

  import ShowMoreContainer from '@ya-erm/svelte-ui/ShowMoreContainer';

  import { currencyRatesStore, memberSettingsStore } from '#lib/data/index.js';
  import type { TransactionViewModel } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderFormSubmitButton from '#lib/ui/layout/HeaderFormSubmitButton.svelte';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { findCurrencyRate, getSearchParam, setSearchParam } from '#lib/utils/index.js';

  import TransactionListItem from './TransactionListItem.svelte';
  import EditTransaction from './edit/EditTransaction.svelte';

  export let transactions: TransactionViewModel[];
  export let categoryAmounts:
    { currency: string; byId: ReadonlyMap<string, { accountAmount: number; sum: number }> } | undefined = undefined;
  export let hideAccount: boolean = false;
  /** Details are shown next to the list by the parent, do not open them as a nested screen */
  export let inlineDetails: boolean = false;
  /** Selection mode for linking a payment without opening its editor. */
  export let onSelect: ((transaction: TransactionViewModel) => void) | null = null;
  export let selectedId: string | null = null;

  $: currencyRates = $currencyRatesStore;
  $: settings = $memberSettingsStore;

  let limit = 20;

  $: sortedTransactions = [...transactions].sort((a, b) => dayjs(b.date).diff(dayjs(a.date)));
  $: transactionsByDate = sortedTransactions
    .slice(0, limit)
    .reduce((res: { [key: string]: TransactionViewModel[] }, t) => {
      const date = dayjs(t.date).format('YYYY-MM-DD');
      if (!res[date]) res[date] = [];
      res[date].push(t);
      return res;
    }, {});

  $: operationId = getSearchParam($page, 'operation-id');
  const openOperationForm = (id: string) => setSearchParam($page, 'operation-id', id, { replace: inlineDetails });
  const closeOperationForm = () => history.back();
</script>

<ShowMoreContainer bind:limit step={20} total={sortedTransactions.length} translate={$translate}>
  <ul class="flex-col gap-1">
    {#each Object.entries(transactionsByDate) as [date, transactions] (date)}
      <div>{dayjs(date).format('DD MMMM YYYY')}</div>
      {#each transactions as transaction (transaction.id)}
        {@const counted = categoryAmounts?.byId.get(transaction.id)}
        {@const share =
          counted && (transaction.debt || counted.accountAmount !== transaction.amount) ? counted : undefined}
        <TransactionListItem
          {transaction}
          amountOverride={share?.accountAmount ?? null}
          categoryShare={share && categoryAmounts ? { sum: share.sum, currency: categoryAmounts.currency } : undefined}
          {hideAccount}
          currencyRate={findCurrencyRate(currencyRates, settings?.currency, transaction.account.currency)}
          onClick={(transaction) => (onSelect ? onSelect(transaction) : openOperationForm(transaction.id))}
          selected={onSelect ? transaction.id === selectedId : inlineDetails && transaction.id === operationId}
        />
      {/each}
    {/each}
  </ul>
</ShowMoreContainer>

{#if !onSelect}<SubScreen
    manageHistory={false}
    visible={!inlineDetails && operationId !== null}
    title={$translate('transactions.edit_transaction')}
    onBack={closeOperationForm}
    rightSlot={HeaderFormSubmitButton}
  >
    <EditTransaction id={operationId} onBack={closeOperationForm} />
  </SubScreen>{/if}

<style>
  ul {
    list-style: none;
    padding: 0 1rem;
  }
</style>
