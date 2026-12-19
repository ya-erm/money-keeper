<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { accountTypeIcons } from './accountTypeIcons';
  import { accountTypes, type AccountProduct } from '#lib/data/accountProduct.js';
  import { activeLocale, translate } from '#lib/translate/index.js';

  export let product: AccountProduct;
  export let showRate = false;

  $: locale = $activeLocale ?? 'en-US';
  $: rate = showRate && 'annualRate' in product ? product.annualRate : undefined;
  $: formattedRate = rate?.toLocaleString(locale, { maximumFractionDigits: 20 });
</script>

{#if accountTypes.includes(product.type)}
  <div class="summary" data-testId="AccountProduct">
    <Icon name={accountTypeIcons[product.type]} size={1.125} />
    <span class="type">{$translate(`accounts.type.${product.type}`)}</span>
    {#if showRate && formattedRate}
      <span class="rate">· {formattedRate}%</span>
    {/if}
  </div>
{/if}

<style>
  .summary {
    width: 100%;
    color: var(--secondary-text-color);
    font-size: 0.875rem;
    line-height: 1.35;
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .type {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .rate {
    flex-shrink: 0;
    white-space: nowrap;
  }
</style>
