<script lang="ts">
  import { conversionRates } from '#lib/currencies/conversionRates.js';
  import dayjs from 'dayjs';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import { automaticCategoryColor, categoryColor } from '#lib/categoryColor.js';
  import { categoriesStore, operationsStore, settingsStore } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import { formatMoney } from '#lib/utils/index.js';

  import { getExpenseCategoriesPreview } from './categoryPreview';
  import { debtGroupId } from './categories/categoryGroup';

  const otherColor = '#a8adb4';

  $: ({ mainCurrency, getRate } = $conversionRates);
  $: preview = getExpenseCategoriesPreview($operationsStore, getRate, dayjs(), 3, $localAccountBalancesHidden);
  $: balancesHidden = ($settingsStore.hideBalances ?? false) || preview.hasHiddenBalanceAccount;
  $: legendItems = [
    ...preview.categories.map((category) => ({
      ...category,
      color: categoryColor(category.color) ?? automaticCategoryColor($categoriesStore, category.id),
    })),
    ...(preview.otherAmount > 0
      ? [
          {
            id: 'other',
            name: $translate('analytics.cards.categories.other'),
            missingRate: false,
            amount: preview.otherAmount,
            percentage: preview.otherPercentage,
            color: otherColor,
          },
        ]
      : []),
  ];
  $: donutGradient = (() => {
    let start = 0;
    if (!preview.total) return 'var(--border-color)';
    const segments = legendItems
      .filter((item) => item.percentage > 0)
      .map((item) => {
        const end = start + item.percentage;
        const segment = `${item.color} ${start}% ${end}%`;
        start = end;
        return segment;
      });
    return `conic-gradient(${segments.join(', ')})`;
  })();

  const formatPercent = (value: number) => `${formatMoney(value, { maxPrecision: value >= 10 ? 0 : 1 })}%`;
</script>

<div class="categories-preview" class:empty={!legendItems.length}>
  {#if legendItems.length}
    <span class="donut" style:background={donutGradient} aria-hidden="true"></span>
    <ol
      class="category-legend"
      class:amounts-hidden={balancesHidden}
      aria-label={$translate('analytics.cards.categories.month')}
    >
      {#each legendItems as item (item.id)}
        {@const unavailable = item.missingRate && !item.amount}
        <li>
          <span class="category-name">
            <span class="color" style:background-color={item.color}></span>
            <span class="name">{item.id === debtGroupId ? $translate('system.category.debt_out') : item.name}</span>
          </span>
          {#if !balancesHidden}
            <span class="amount"
              >{unavailable ? '—' : formatMoney(-item.amount, { currency: mainCurrency, maxPrecision: 0 })}</span
            >
          {/if}
          <span class="percentage">{unavailable ? '—' : formatPercent(item.percentage)}</span>
        </li>
      {/each}
    </ol>
  {:else}
    <span class="empty-message">{$translate('analytics.cards.categories.no_expenses')}</span>
  {/if}
</div>

<style>
  .categories-preview {
    display: grid;
    grid-template-columns: 23% minmax(0, 1fr);
    align-items: center;
    min-height: 6rem;
  }

  .categories-preview.empty {
    display: flex;
    justify-content: center;
  }

  .donut {
    position: relative;
    display: block;
    width: min(4.5rem, calc(100% - 0.75rem));
    aspect-ratio: 1;
    justify-self: center;
    border-radius: 50%;
  }

  .donut::after {
    position: absolute;
    inset: 1.1rem;
    content: '';
    background: var(--header-background-color);
    border-radius: inherit;
  }

  .category-legend {
    display: grid;
    grid-auto-rows: 1.5rem;
    align-self: stretch;
    min-width: 0;
    margin: 0;
    padding: 0;
    border-left: 1px solid var(--border-color);
    list-style: none;
  }

  .category-legend li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 6.75rem 2.4rem;
    align-items: center;
    min-width: 0;
    font-size: 0.75rem;
    line-height: 1.15;
    border-bottom: 1px solid var(--border-color);
  }

  .category-legend li:last-child {
    border-bottom: 0;
  }

  .category-legend.amounts-hidden li {
    grid-template-columns: minmax(0, 1fr) 2.4rem;
  }

  .category-name {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    padding: 0 0.5rem;
  }

  .color {
    width: 0.55rem;
    height: 0.55rem;
    border-radius: 50%;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .amount,
  .percentage {
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 0.4rem;
    white-space: nowrap;
    border-left: 1px solid var(--border-color);
  }

  .percentage,
  .empty-message {
    color: var(--secondary-text-color);
  }

  @media (max-width: 22rem) {
    .category-legend li {
      grid-template-columns: minmax(0, 1fr) 5.25rem 2.2rem;
      font-size: 0.68rem;
    }

    .category-legend.amounts-hidden li {
      grid-template-columns: minmax(0, 1fr) 2.2rem;
    }

    .donut::after {
      inset: 0.9rem;
    }

    .category-name {
      gap: 0.3rem;
      padding-inline: 0.35rem;
    }

    .amount,
    .percentage {
      padding-inline: 0.25rem;
    }
  }
</style>
