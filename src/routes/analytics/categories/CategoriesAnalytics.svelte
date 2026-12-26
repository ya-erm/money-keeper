<script lang="ts">
  import { conversionRates } from '#lib/currencies/conversionRates.js';
  import { cubicInOut } from 'svelte/easing';
  import { slide } from 'svelte/transition';
  import dayjs, { type Dayjs } from 'dayjs';
  import { automaticCategoryColor, categoryColor, categoryForeground } from '#lib/categoryColor.js';
  import { categoryIconColorsStore } from '#lib/categoryAppearance.js';
  import CategoryColors from './CategoryColors.svelte';
  import { personalAmount } from '#lib/debts/calculations.js';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import type { CategoryWalletFilter } from '#lib/data/interfaces.js';

  import { categoriesStore, operationsStore, settingsStore } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { formatMoney, groupBySelector, hasHiddenBalanceAccount, isBalanceHidden } from '#lib/utils/index.js';

  import TransactionList from '../../transactions/TransactionList.svelte';

  import { analyticsBalancesVisibilityMode } from '../store';
  import CategoryBreakdown, { type BreakdownRow } from './CategoryBreakdown.svelte';
  import MonthSelect from './MonthSelect.svelte';
  import { categoryGroupId, debtGroupId } from './categoryGroup';
  import { groupTransactionsByComment } from './groupTransactionsByComment';
  import { intervalEndStore, intervalStartStore, intervalTypeStore, selectedMonth } from './store';
  import { splitWalletAmount, walletDistribution, type WalletOption } from '#lib/wallets/distribution.js';

  import RingChart from '../RingChart.svelte';
  import MissingRates from '../MissingRates.svelte';
  export let circular = false;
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
  $: transactions = $operationsStore;

  $: ({ mainCurrency, getRate } = $conversionRates);
  $: balancesHidden = $settingsStore.hideBalances ?? false;

  let selectedCategoryId: string | null = null;
  let commentsExpanded = true;
  let walletsExpanded = true;
  let direction: 'IN' | 'OUT' = 'OUT';
  $: custom = $intervalTypeStore === 'custom';
  $: month = dayjs($selectedMonth ?? undefined).startOf('month');
  $: startDate = custom ? dayjs($intervalStartStore).startOf('day') : month;
  $: endDate = custom ? dayjs($intervalEndStore).endOf('day') : month.endOf('month');

  const handleDateChange = (value: { startDate: Dayjs }) => {
    selectedMonth.set(value.startDate.format('YYYY-MM'));
    selectedCategoryId = null;
  };
  let touch: { x: number; y: number } | undefined;
  function startSwipe(event: TouchEvent) {
    touch =
      circular && !custom && event.touches.length === 1
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : undefined;
  }
  function finishSwipe(event: TouchEvent) {
    if (!touch || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - touch.x;
    const dy = event.changedTouches[0].clientY - touch.y;
    touch = undefined;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy))
      handleDateChange({ startDate: month.add(dx < 0 ? 1 : -1, 'month') });
  }

  $: periodTransactions = transactions.filter((t) => {
    const time = dayjs(t.date).valueOf();
    return time >= startDate.valueOf() && time <= endDate.valueOf() && categoryGroupId(t) !== null;
  });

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
        accountAmount === 0 ? 0 : (transaction.category.type === 'IN' ? 1 : -1) * getRate(transaction.account.currency);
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
  $: missingRate = (id: string) => {
    const amounts = analyticsAmounts.get(id);
    return !!amounts?.accountAmount && amounts.sum === 0;
  };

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
        unavailable: !sum && !!transactions?.some((t) => missingRate(t.id)),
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
          unavailable: !group.sum && group.transactions.some((t) => missingRate(t.id)),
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

  $: chartGroups = circular
    ? groups.filter((g) => g.category?.type === direction).sort((a, b) => Math.abs(b.sum) - Math.abs(a.sum))
    : [];
  let colorId: string | undefined;
  $: editableIds = new Set(categories.map((item) => item.id));
  export function openColors() {
    colorId =
      selectedGroup && editableIds.has(selectedGroup.categoryId)
        ? selectedGroup.categoryId
        : (chartGroups.find((group) => editableIds.has(group.categoryId))?.categoryId ?? categories[0]?.id);
  }
  $: slices = chartGroups.map((group) => {
    const color = categoryColor(group.category?.color) ?? automaticCategoryColor(categories, group.categoryId);
    return {
      id: group.categoryId,
      name:
        group.categoryId === debtGroupId
          ? $translate('system.category.debt_out')
          : (group.category?.name ?? group.categoryId),
      value: Math.abs(group.sum),
      unavailable: group.unavailable,
      icon: group.category?.icon || 'mdi:folder-outline',
      hidden: amountHidden(group.hasHiddenBalanceAccount),
      color,
      iconColor: categoryForeground(color),
    };
  });
  let list: HTMLUListElement;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function foldRow(node: HTMLElement) {
    if (!circular || reducedMotion()) return { duration: 0 };
    const { css, ...options } = slide(node, { duration: 300, easing: cubicInOut });
    // Fade the contents before the row becomes too short to fit its text.
    return { ...options, css: (t: number, u: number) => `${css?.(t, u)}; opacity: ${t * t}` };
  }

  function choose(id: string | null) {
    if (circular && id && !selectedGroup) {
      const page = list.closest('.page');
      if (page && list.getBoundingClientRect().top < page.getBoundingClientRect().top) {
        list.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
      }
    }
    selectedCategoryId = id;
  }
</script>

<div
  class="p-1"
  class:circular
  role="group"
  aria-label={$translate('analytics.cards.categories')}
  on:touchstart={startSwipe}
  on:touchend={finishSwipe}
  on:touchcancel={() => (touch = undefined)}
>
  {#if circular}
    <MonthSelect {startDate} {endDate} onChange={handleDateChange} let:open>
      <RingChart
        items={slices}
        monthKey={custom ? null : month.format('YYYY-MM')}
        label={$translate(direction === 'OUT' ? 'categories.outgoings' : 'categories.incomings')}
        currency={mainCurrency}
        selectedId={selectedGroup?.categoryId ?? null}
        onSelect={choose}
      >
        <button slot="period" type="button" class="period" class:custom on:click={open}>
          {#if custom}
            {startDate.format('DD.MM.YYYY')} – {endDate.format('DD.MM.YYYY')}
          {:else}
            {startDate.format(startDate.isSame(dayjs(), 'year') ? 'MMMM' : 'MMMM YYYY')}
          {/if}
        </button>
        <div slot="label" let:nameText class="direction">
          <span aria-hidden="true">{nameText}</span>
          <span class="chevron"><Icon name="mdi:chevron-right" size={1} /></span>
          <select
            aria-label={$translate('analytics.income_expenses.title')}
            value={selectedGroup ? 'selected' : direction}
            on:change={(event) => {
              direction = event.currentTarget.value === 'IN' ? 'IN' : 'OUT';
              choose(null);
            }}
          >
            {#if selectedGroup}<option value="selected" disabled hidden>{nameText}</option>{/if}
            <option value="OUT">{$translate('categories.outgoings')}</option>
            <option value="IN">{$translate('categories.incomings')}</option>
          </select>
        </div>
      </RingChart>
    </MonthSelect>
    {#if !chartGroups.length}
      <p class="empty-selection">
        {$translate(selectedWalletIds?.size === 0 ? 'analytics.categories.no_wallets_selected' : 'analytics.empty')}
      </p>
    {/if}
  {:else}
    <MonthSelect {startDate} {endDate} onChange={handleDateChange} />
  {/if}

  <MissingRates
    floating={circular}
    currencies={filteredTransactions
      .filter((t) => (!circular || t.category.type === direction) && missingRate(t.id))
      .map((t) => t.account.currency)}
  />
  <div class="summary-by-categories">
    <ul class="list" bind:this={list}>
      {#each circular ? chartGroups : groups as group (group.categoryId)}
        {#if !circular || !selectedGroup || selectedGroup.categoryId === group.categoryId}
          {@const color = circular
            ? (categoryColor(group.category?.color) ?? automaticCategoryColor(categories, group.categoryId))
            : $categoryIconColorsStore?.get(group.categoryId)?.backgroundColor}
          {@const editable = circular && editableIds.has(group.categoryId)}
          <li
            transition:foldRow
            class="item"
            class:editable
            class:selected={selectedCategoryId === group.categoryId}
            data-id={group.categoryId}
          >
            {#snippet distributionBar()}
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
            {/snippet}
            {#if editable && color}
              <button
                type="button"
                class="edit-color"
                aria-label={`${$translate('categories.color')} · ${group.category?.name}`}
                aria-haspopup="dialog"
                on:click={() => (colorId = group.categoryId)}
              >
                <span class="badge" style:background-color={color} style:color={categoryForeground(color)}>
                  <Icon name={group.category?.icon || 'mdi:folder-outline'} size={1.25} />
                </span>
              </button>
            {/if}
            <button
              on:click={() => choose(selectedCategoryId === group.categoryId ? null : group.categoryId)}
              aria-expanded={selectedCategoryId === group.categoryId}
            >
              <div class="category">
                {#if !editable}
                  {#if color}
                    <span class="badge" style:background-color={color} style:color={categoryForeground(color)}>
                      <Icon name={group.category?.icon || 'mdi:folder-outline'} size={1.25} />
                    </span>
                  {:else}
                    <Icon name={group.category?.icon || 'mdi:folder-outline'} />
                  {/if}
                {/if}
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
                  {:else if group.unavailable}
                    —
                  {:else}
                    {formatMoney(group.sum, { currency: mainCurrency })}
                  {/if}
                </span>
                <span class="percentage"
                  >{group.unavailable
                    ? '—'
                    : formatPercent(getGroupPercentage(group, incomingTotal, outgoingTotal))}</span
                >
              </div>
              {#if circular}
                {@render distributionBar()}
              {/if}
            </button>
            {#if !circular}
              {@render distributionBar()}
            {/if}
          </li>
        {/if}
      {/each}
    </ul>
    {#if !circular}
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
            {:else if !incomingTotal && groups.some((g) => g.category?.type === 'IN' && g.unavailable)}
              —
            {:else}
              {formatMoney(incomingTotal, { currency: mainCurrency })}
            {/if}
          </div>
          <div>{$translate('categories.outgoings')}:</div>
          <div>
            {#if totalsHidden}
              <HiddenMoney currency={mainCurrency} />
            {:else if !outgoingTotal && groups.some((g) => g.category?.type === 'OUT' && g.unavailable)}
              —
            {:else}
              {formatMoney(-outgoingTotal, { currency: mainCurrency })}
            {/if}
          </div>
        </div>
      </div>
    {/if}
  </div>
</div>

{#if colorId}
  <CategoryColors initialId={colorId} onClose={() => (colorId = undefined)} />
{/if}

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
  .circular {
    touch-action: pan-y pinch-zoom;
    padding-top: 0.7rem;
  }
  .period {
    border: none;
    padding: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: min(1rem, 6.25cqi);
    font-weight: 500;
    cursor: pointer;
    width: 50cqi;
    pointer-events: auto;
    height: 100%;
    line-height: 1.1;
  }
  .period.custom {
    font-size: min(0.875rem, 5.5cqi);
    transform: translateY(-2cqi);
  }
  .direction {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 40cqi;
    max-width: 50cqi;
    height: 100%;
    font-size: min(0.94rem, 6cqi);
    color: var(--active-color);
  }
  .direction > span:first-child {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chevron {
    display: flex;
    transform: rotate(90deg);
  }
  .direction select {
    pointer-events: auto;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    font-size: 16px;
  }
  .direction:has(:focus-visible) {
    outline: 2px solid var(--active-color);
    border-radius: 0.3rem;
  }
  .circular .list:not(:empty) {
    background: var(--header-background-color);
    border-radius: 1rem;
    margin: 0.6rem 0 0;
    padding: 0 0.8rem;
    gap: 0;
  }
  .circular .item {
    padding: 0.38rem 0;
  }
  .circular .item.editable {
    display: grid;
    grid-template-columns: 2.55rem minmax(0, 1fr);
    padding: 0;
  }
  .circular .editable .edit-color {
    min-height: 2.76rem;
    justify-content: flex-start;
  }
  .circular .item button:not(.edit-color) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content;
    align-content: center;
    gap: 1px 0.4rem;
  }
  .circular .category-values {
    grid-template-columns: max-content minmax(2.6rem, max-content);
    column-gap: 0.55rem;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .circular .percentage {
    font-size: 0.92rem;
  }
  .circular .category {
    text-align: left;
    gap: 0.55rem;
  }
  .circular .category > span:last-child {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
  }
  .badge {
    flex: 0 0 2rem;
    width: 2rem;
    height: 2rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
  }
  .circular .wallet-distribution {
    grid-column: 1 / -1;
    margin: 0;
  }
  .circular .item:not(.editable) button {
    position: relative;
    min-height: 2rem;
    padding-inline-start: 2.55rem;
  }
  .circular .item:not(.editable) .badge {
    position: absolute;
    inset-inline-start: 0;
    top: 50%;
    transform: translateY(-50%);
  }

  @media (max-width: 360px) {
    .circular .list:not(:empty) {
      padding-inline: 0.55rem;
    }
    .circular .category-values {
      font-size: 0.9rem;
      column-gap: 0.35rem;
      grid-template-columns: max-content minmax(2.25rem, max-content);
    }
    .circular .percentage {
      font-size: 0.83rem;
    }
  }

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
