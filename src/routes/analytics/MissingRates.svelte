<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { conversionRates } from '#lib/currencies/conversionRates.js';
  import { currencyRatesStore } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import { findCurrencyRate } from '#lib/utils/findCurrencyRate.js';
  import CurrencyRateModal from '../settings/currency-rates/CurrencyRateModal.svelte';

  export let currencies: string[];
  let opened = false;
  let selected = '';
  $: ({ mainCurrency, getRate, pending } = $conversionRates);
  $: missing = [...new Set(currencies)].filter((currency) => !getRate(currency));
  $: unresolved = missing.filter((currency) => !pending(currency));
</script>

{#if missing.length}
  <div class="notice" role="status">
    <Icon name="mdi:alert-circle-outline" size={1.25} />
    <div>
      {#if unresolved.length}
        {$translate('analytics.missing_rates')}
        {#each unresolved as currency (currency)}
          <button
            type="button"
            on:click={() => {
              selected = currency;
              opened = true;
            }}
          >
            {$translate('analytics.set_rate')}
            {currency} → {mainCurrency}
          </button>
        {/each}
      {:else}
        {$translate('common.loading')}
      {/if}
    </div>
  </div>
{/if}

{#if opened}
  <CurrencyRateModal
    bind:opened
    item={findCurrencyRate($currencyRatesStore, mainCurrency, selected)}
    from={selected}
    to={mainCurrency}
  />
{/if}

<style>
  .notice {
    display: flex;
    align-items: flex-start;
    gap: 0.625rem;
    grid-column: 1 / -1;
    padding: 0.875rem;
    border: 1px solid var(--border-color);
    border-radius: 0.5rem;
    background: var(--header-background-color);
    font-size: 0.875rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .notice :global(svg) {
    flex-shrink: 0;
    color: #df9233;
  }
  button {
    display: block;
    margin-top: 0.375rem;
    padding: 0.25rem 0;
    border: none;
    background: none;
    color: var(--active-color);
    font: inherit;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
  }
</style>
