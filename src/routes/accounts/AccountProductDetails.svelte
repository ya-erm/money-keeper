<script lang="ts">
  import dayjs from 'dayjs';
  import type { AccountProduct } from '#lib/data/accountProduct.js';
  import { activeLocale, translate } from '#lib/translate/index.js';

  export let product: AccountProduct;

  $: locale = $activeLocale ?? 'en-US';
  $: rate = 'annualRate' in product ? product.annualRate : undefined;
  $: formattedRate = rate?.toLocaleString(locale, { maximumFractionDigits: 20 });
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

{#if formattedRate || period || terms?.autoRenew}
  <div class="details" data-testId="AccountProductDetails">
    {#if formattedRate}
      <div>{$translate('accounts.rate_summary', { values: { rate: formattedRate } })}</div>
    {/if}
    {#if period || terms?.autoRenew}
      <div>{[period, terms?.autoRenew && $translate('accounts.auto_renew')].filter(Boolean).join(' · ')}</div>
    {/if}
  </div>
{/if}

<style>
  .details {
    width: 100%;
    color: var(--secondary-text-color);
    font-size: 0.875rem;
    line-height: 1.35;
    text-align: center;
  }
</style>
