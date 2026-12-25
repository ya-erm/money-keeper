<script lang="ts">
  import dayjs from 'dayjs';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { estimateInterest, type AccountProduct } from '#lib/data/accountProduct.js';
  import { activeLocale, translate } from '#lib/translate/index.js';

  import InterestEstimate from './InterestEstimate.svelte';

  export let product: AccountProduct;
  export let currency: string;
  export let balance: number | null;

  let opened = false;
  $: estimate = balance === null ? undefined : estimateInterest(product, balance);
  $: if (!estimate) opened = false;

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
      {@const rateLabel = $translate('accounts.rate_summary', { values: { rate: formattedRate } })}
      {#if estimate}
        <button
          type="button"
          class="rate"
          aria-haspopup="dialog"
          aria-label={`${rateLabel} · ${$translate('accounts.estimate')}`}
          on:click={() => (opened = true)}
        >
          {rateLabel}
          <Icon name="mdi:information-outline" size={1.125} color="var(--active-color)" />
        </button>
        {#if opened && balance !== null}
          <InterestEstimate {estimate} {rateLabel} {period} {balance} {currency} onClose={() => (opened = false)} />
        {/if}
      {:else}
        <div>{rateLabel}</div>
      {/if}
    {/if}
    {#if period || terms?.autoRenew}
      <div>{[period, terms?.autoRenew && $translate('accounts.auto_renew')].filter(Boolean).join(' · ')}</div>
    {/if}
  </div>
{/if}

<style>
  .rate {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    padding: 0.25rem 0.5rem;
    min-height: 2rem;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
    border-radius: 0.5rem;
  }
  .details {
    width: 100%;
    color: var(--secondary-text-color);
    font-size: 0.875rem;
    line-height: 1.35;
    text-align: center;
  }
</style>
