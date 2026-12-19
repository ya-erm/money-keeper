<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { accountTypeIcons } from './accountTypeIcons';
  import dayjs from 'dayjs';
  import { accountTypes, type AccountProduct } from '#lib/data/accountProduct.js';
  import { activeLocale, translate } from '#lib/translate/index.js';

  export let product: AccountProduct;
  export let compact = false;

  $: locale = $activeLocale ?? 'en-US';
  $: rate = 'annualRate' in product ? product.annualRate : undefined;
  $: terms = product.type === 'deposit' ? product : undefined;
  $: dateFormat = locale === 'ru-RU' ? 'DD.MM.YYYY' : 'MMM D, YYYY';
  $: start = terms?.openedOn && dayjs(terms.openedOn).format(dateFormat);
  $: end = terms?.maturesOn && dayjs(terms.maturesOn).format(dateFormat);
  $: period =
    start && end
      ? `${start} – ${end}`
      : [
          start && $translate('accounts.from_date', { values: { date: start } }),
          end && $translate('accounts.until_date', { values: { date: end } }),
          terms?.termMonths && $translate('accounts.term_summary', { values: { months: terms.termMonths } }),
        ]
          .filter(Boolean)
          .join(' · ');
</script>

{#if accountTypes.includes(product.type)}
  <div class="summary" class:compact data-testId="AccountProduct">
    <div class="product-line">
      <Icon name={accountTypeIcons[product.type]} size={1.125} />
      <span
        >{$translate(`accounts.type.${product.type}`)}
        {#if rate != null}
          · {$translate('accounts.rate_summary', {
            values: { rate: rate.toLocaleString(locale, { maximumFractionDigits: 20 }) },
          })}
        {/if}</span
      >
    </div>
    {#if !compact && (period || terms?.autoRenew)}
      <div class="period">
        {[period, terms?.autoRenew && $translate('accounts.auto_renew')].filter(Boolean).join(' · ')}
      </div>
    {/if}
  </div>
{/if}

<style>
  .summary {
    width: 100%;
    font-size: 0.875rem;
    line-height: 1.35;
    text-align: center;
  }
  .product-line {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
  }
  .compact .product-line {
    justify-content: flex-start;
  }
  .period,
  .compact {
    color: var(--secondary-text-color);
  }
  .compact {
    text-align: start;
  }
</style>
