<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';
  import { personalAmount } from '#lib/debts/calculations.js';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import type { CategoryWalletFilter } from '#lib/data/interfaces.js';

  import {
    categoriesStore,
    currencyRatesStore,
    memberSettingsStore,
    operationsStore,
    settingsStore,
  } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import {
    findRate,
    formatMoney,
    groupBySelector,
    hasHiddenBalanceAccount,
    isBalanceHidden,
  } from '#lib/utils/index.js';

  import TransactionList from '../../transactions/TransactionList.svelte';

  import { analyticsBalancesVisibilityMode } from '../store';
  import CategoryBreakdown, { type BreakdownRow } from './CategoryBreakdown.svelte';
  import MonthSelect from './MonthSelect.svelte';
  import { categoryGroupId, debtGroupId } from './categoryGroup';
  import { groupTransactionsByComment } from './groupTransactionsByComment';
  import { intervalEndStore, intervalStartStore, intervalTypeStore } from './store';
  import { splitWalletAmount, walletDistribution, type WalletOption } from '#lib/wallets/distribution.js';

  export let walletsEnabled: boolean;
  export let options: WalletOption[];
  export let filter: CategoryWalletFilter;
  type AnalyticsAmount = {
    sum: number;
    accountAmount: number;
    shares?: ReadonlyMap<string, number>;
    excluded?: boolean;
  };

  $: categories = $categoriesStore;
  $: currencyRates = $currencyRatesStore;
  $: settings = $memberSettingsStore;
  $: transactions = $operationsStore;

  $: mainCurrency = settings?.currency ?? 'USD';
  $: balancesHidden = $settingsStore.hideBalances ?? false;

  let startDate = dayjs().startOf('month');
  let endDate = dayjs().endOf('month');
  let selectedCategoryId: string | null = null;
  let commentsExpanded = true;
  let walletsExpanded = true;

  $: if ($intervalTypeStore === 'custom') {
    startDate = dayjs($intervalStartStore);
    endDate = dayjs($intervalEndStore);
  } else {
    startDate = dayjs().startOf('month');
    endDate = dayjs().endOf('month');
  }

  const handleDateChange = (value: { startDate: Dayjs; endDate: Dayjs }) => {
    startDate = value.startDate;
    endDate = value.endDate;
    selectedCategoryId = null;
  };

  $: findRateFn = (currency: string) => findRate(currencyRates, mainCurrency, currency);

  $: periodTransactions = transactions.filter(
    (t) => dayjs(t.date).isAfter(startDate) && dayjs(t.date).isBefore(endDate) && categoryGroupId(t) !== null,
  );

  $: knownWalletIds = new Set(options.map(({ id }) => id));
  $: selectedWalletIds =
    walletsEnabled && filter.selectedIds !== null
      ? new Set(filter.selectedIds.filter((id) => knownWalletIds.has(id)))
      : null;
  $: showDistribution = walletsEnabled && filter.showDistribution && (selectedWalletIds?.size ?? options.length) > 1;
  $: analyticsAmounts = new Map<string, AnalyticsAmount>(
    periodTransactions.map((transaction) => {
      const accountAmount = personalAmount(transaction);
      const signedRate =
        accountAmount === 0
          ? 0
          : (transaction.category.type === 'IN' ? 1 : -1) * findRateFn(transaction.account.currency);
      const fullAmount = accountAmount * signedRate;
      const needsWalletDetails = walletsEnabled && categoryGroupId(transaction) === selectedCategoryId;
      if (!selectedWalletIds && !showDistribution && !needsWalletDetails) {
        return [transaction.id, { sum: fullAmount, accountAmount }];
      }

      const shares = splitWalletAmount(transaction.amount, transaction.walletAllocation, accountAmount, knownWalletIds);
      const originalWalletCount = shares.size;
      let selectedAmount = 0;
      for (const [id, value] of shares) {
        if (selectedWalletIds && !selectedWalletIds.has(id)) {
          shares.delete(id);
          continue;
        }
        selectedAmount += value;
        shares.set(id, value * signedRate);
      }
      // Keep the exact payment amount when the filter includes every share of this operation.
      if (shares.size === originalWalletCount) return [transaction.id, { sum: fullAmount, accountAmount, shares }];
      const sum = selectedAmount * signedRate;
      return [transaction.id, { sum, accountAmount: selectedAmount, shares, excluded: shares.size === 0 }];
    }),
  );
  $: filteredTransactions = periodTransactions.filter((transaction) => !analyticsAmounts.get(transaction.id)?.excluded);

  $: transactionsByCategories = groupBySelector(filteredTransactions, (transaction) => categoryGroupId(transaction)!);
  $: groups = Object.entries(transactionsByCategories)
    .map(([categoryId, transactions]) => {
      const category = categories.find((c) => c.id === categoryId) ?? transactions?.[0]?.category;
      // Local aggregation for this calculation, with no reactive consumers of the map itself.
      // eslint-disable-next-line svelte/prefer-svelte-reactivity
      const walletAmounts = new Map<string, number>();
      // eslint-disable-next-line svelte/prefer-svelte-reactivity
      const hiddenWalletIds = new Set<string>();
      const needsWalletDetails = walletsEnabled && categoryId === selectedCategoryId;
      let sum = 0;
      for (const transaction of transactions ?? []) {
        const amounts = analyticsAmounts.get(transaction.id);
        sum += amounts?.sum ?? 0;
        if ((showDistribution || needsWalletDetails) && amounts?.shares) {
          const accountHidden =
            needsWalletDetails && isBalanceHidden(null, transaction.account, $localAccountBalancesHidden);
          for (const [id, value] of amounts.shares) {
            walletAmounts.set(id, (walletAmounts.get(id) ?? 0) + value);
            if (accountHidden && value !== 0) hiddenWalletIds.add(id);
          }
        }
      }
      return {
        category,
        categoryId,
        transactions: transactions ?? [],
        hasHiddenBalanceAccount: hasHiddenBalanceAccount(
          null,
          transactions?.map((transaction) => transaction.account) ?? [],
          $localAccountBalancesHidden,
        ),
        sum,
        walletAmounts,
        hiddenWalletIds,
        distribution: walletAmounts.size ? walletDistribution(walletAmounts, options) : [],
      };
    })
    .sort((a, b) => a.sum - b.sum);

  $: selectedGroup = groups.find((group) => group.categoryId === selectedCategoryId);
  $: amountHidden = (accountHidden: boolean) =>
    $analyticsBalancesVisibilityMode === 'hide' ||
    ($analyticsBalancesVisibilityMode !== 'show' && (balancesHidden || accountHidden));
  let commentRows: BreakdownRow[];
  $: {
    const category = selectedGroup;
    commentRows = category
      ? groupTransactionsByComment(
          category.transactions,
          (transaction) => analyticsAmounts.get(transaction.id)?.sum ?? 0,
        ).map((group) => ({
          id: group.comment,
          name: group.comment ?? $translate('analytics.categories.no_comment'),
          muted: !group.comment,
          sum: group.sum,
          percent: category.sum ? (100 * Math.abs(group.sum)) / Math.abs(category.sum) : 0,
          hideAmount: amountHidden(
            hasHiddenBalanceAccount(
              null,
              group.transactions.map((transaction) => transaction.account),
              $localAccountBalancesHidden,
            ),
          ),
        }))
      : [];
  }
  $: walletRows =
    selectedGroup?.distribution.map((segment) => ({
      ...segment,
      sum: selectedGroup?.walletAmounts.get(segment.id) ?? 0,
      hideAmount: amountHidden(selectedGroup?.hiddenWalletIds.has(segment.id) ?? false),
    })) ?? [];
  $: incomingTotal = groups.filter((g) => g.category?.type === 'IN').reduce((sum, g) => sum + g.sum, 0);
  $: outgoingTotal = Math.abs(groups.filter((g) => g.category?.type === 'OUT').reduce((sum, g) => sum + g.sum, 0));
  $: totalsHidden = amountHidden(groups.some((group) => group.hasHiddenBalanceAccount));

  const getGroupPercentage = (group: (typeof groups)[number], incomingTotal: number, outgoingTotal: number) => {
    const total = group.category?.type === 'IN' ? incomingTotal : outgoingTotal;
    return total ? (100 * Math.abs(group.sum)) / total : 0;
  };

  const formatPercent = (value: number) => `${formatMoney(value, { maxPrecision: value > 10 ? 0 : 1 })}%`;
</script>

<div class="p-1">
  <MonthSelect {startDate} {endDate} onChange={handleDateChange} />

  <div class="summary-by-categories">
    <ul class="list">
      {#each groups as group (group.categoryId)}
        <li class="item" class:selected={selectedCategoryId === group.categoryId} data-id={group.categoryId}>
          <button
            on:click={() => (selectedCategoryId = selectedCategoryId !== group.categoryId ? group.categoryId : null)}
            aria-expanded={selectedCategoryId === group.categoryId}
          >
            <div class="category">
              <Icon name={group.category?.icon ?? 'mdi:help'} />
              <span
                >{group.categoryId === debtGroupId
                  ? $translate('system.category.debt_out')
                  : (group.category?.name ?? group.categoryId)}</span
              >
            </div>
            <div class="category-values">
              <span class="amount">
                {#if amountHidden(group.hasHiddenBalanceAccount)}
                  <HiddenMoney currency={mainCurrency} />
                {:else}
                  {formatMoney(group.sum, { currency: mainCurrency })}
                {/if}
              </span>
              <span class="percentage">{formatPercent(getGroupPercentage(group, incomingTotal, outgoingTotal))}</span>
            </div>
          </button>
          {#if showDistribution && group.distribution.length}
            {@const label = group.distribution
              .map(({ name, percent }) => `${name} ${formatPercent(percent)}`)
              .join(', ')}
            <div class="wallet-distribution" role="img" aria-label={label} title={label}>
              {#each group.distribution as segment (segment.id)}
                <span style:width={`${segment.percent}%`} style:background={segment.color}></span>
              {/each}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    {#if selectedWalletIds && !groups.length}
      <p class="empty-selection">
        {$translate(selectedWalletIds.size ? 'common.nothing_found' : 'analytics.categories.no_wallets_selected')}
      </p>
    {/if}
    <hr />
    <div class="total-container">
      <div class="total">
        <div>{$translate('categories.incomings')}:</div>
        <div>
          {#if totalsHidden}
            <HiddenMoney currency={mainCurrency} />
          {:else}
            {formatMoney(incomingTotal, { currency: mainCurrency })}
          {/if}
        </div>
        <div>{$translate('categories.outgoings')}:</div>
        <div>
          {#if totalsHidden}
            <HiddenMoney currency={mainCurrency} />
          {:else}
            {formatMoney(-outgoingTotal, { currency: mainCurrency })}
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>

{#if selectedGroup}
  <div class="breakdowns">
    <CategoryBreakdown
      id="category-comments"
      title={$translate('analytics.categories.comments')}
      rows={commentRows}
      currency={mainCurrency}
      bind:expanded={commentsExpanded}
    />
    {#if walletRows.length}
      <CategoryBreakdown
        id="category-wallets"
        title={$translate('analytics.categories.wallets')}
        rows={walletRows}
        currency={mainCurrency}
        bind:expanded={walletsExpanded}
      />
    {/if}
  </div>
  <div class="transactions-preview">
    <TransactionList
      transactions={selectedGroup.transactions}
      categoryAmounts={{ currency: mainCurrency, byId: analyticsAmounts }}
    />
  </div>
{/if}

<style>
  .list {
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .item button {
    padding: 0;
    border: none;
    font-size: 1rem;
    color: var(--primary-text-color);
    background: transparent;
    cursor: pointer;

    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
  }
  .item.selected button {
    color: var(--active-color);
  }
  .wallet-distribution {
    display: flex;
    height: 4px;
    margin-inline-start: 2rem;
    border-radius: 2px;
    overflow: hidden;
  }
  .wallet-distribution > span {
    flex-shrink: 0;
  }
  .empty-selection {
    text-align: center;
    color: var(--secondary-text-color);
  }
  @media (hover: hover) {
    .item button:hover {
      color: var(--active-color);
    }
  }
  .category {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }
  .category > span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .category-values {
    display: grid;
    grid-template-columns: minmax(6rem, auto) minmax(2.75rem, max-content);
    align-items: center;
    column-gap: 0.5rem;
    flex-shrink: 0;
    text-align: right;
  }
  .percentage {
    color: var(--secondary-text-color);
  }
  .amount {
    word-break: keep-all;
  }
  .total-container {
    display: flex;
    justify-content: flex-end;
    text-align: right;
  }
  .total {
    display: grid;
    grid-template-rows: auto auto;
    grid-template-columns: auto auto;
    column-gap: 0.5rem;
    row-gap: 0.25rem;
  }
  .breakdowns {
    margin-top: 0.5rem;
    border-top: 1px solid var(--border-color);
  }
</style>
