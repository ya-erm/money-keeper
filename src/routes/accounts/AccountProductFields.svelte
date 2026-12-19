<script lang="ts">
  import CurrencyField from '#lib/currencies/CurrencyField.svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';
  import {
    accountTypes,
    maturityDate,
    maxTermMonths,
    wholeMonths,
    type AccountProduct,
    type AccountType,
  } from '#lib/data/accountProduct.js';
  import { activeLocale, translate } from '#lib/translate/index.js';

  export let currency: string;
  export let product: AccountProduct | undefined;

  let type: AccountType | '' = product?.type ?? '';
  const deposit = product?.type === 'deposit' ? product : undefined;
  const initialRate = product && 'annualRate' in product ? product.annualRate : undefined;
  let rate =
    initialRate?.toLocaleString($activeLocale ?? 'en-US', { useGrouping: false, maximumFractionDigits: 20 }) ?? '';
  let openedOn = deposit?.openedOn ?? '';
  let termMonths = deposit?.termMonths;
  let maturesOn = deposit?.maturesOn ?? '';
  let autoRenew = deposit?.autoRenew ?? false;

  function changeStart(date: string) {
    openedOn = date;
    if (termMonths) maturesOn = maturityDate(openedOn, termMonths);
    else termMonths = wholeMonths(openedOn, maturesOn);
  }

  function changeTerm(months: number) {
    termMonths = Number.isFinite(months) ? months : undefined;
    maturesOn = maturityDate(openedOn, months);
  }

  function changeEnd(date: string) {
    maturesOn = date;
    termMonths = wholeMonths(openedOn, maturesOn);
  }

  function validateEnd(input: HTMLInputElement, message: string) {
    input.setCustomValidity(message);
    return { update: (next: string) => input.setCustomValidity(next) };
  }

  $: invalidOrder = !!openedOn && !!maturesOn && maturesOn <= openedOn;
  $: annualRate = rate === '' ? undefined : Number(rate.replace(',', '.'));
  $: product =
    type === 'deposit'
      ? { type, annualRate, openedOn: openedOn || undefined, termMonths, maturesOn: maturesOn || undefined, autoRenew }
      : type === 'savings'
        ? { type, annualRate }
        : type
          ? { type }
          : undefined;
</script>

<div class="type-currency">
  <label>
    {$translate('accounts.type')}
    <span class="type-picker">
      <select name="accountType" bind:value={type}>
        <option value="">{$translate('accounts.unspecified')}</option>
        {#each accountTypes as option (option)}
          <option value={option}>{$translate(`accounts.type.${option}`)}</option>
        {/each}
      </select>
      <span aria-hidden="true">{type ? $translate(`accounts.type.${type}`) : $translate('accounts.unspecified')}</span>
      <span class="arrow" aria-hidden="true"><Icon name="mdi:chevron-down" size={1.2} /></span>
    </span>
  </label>
  <CurrencyField label={$translate('accounts.currency')} name="currency" bind:value={currency} compact />
</div>
{#if type === 'savings' || type === 'deposit'}
  <div class="fields" class:paired={type === 'deposit'}>
    <label>
      {$translate('accounts.annual_rate')}
      <input
        type="text"
        inputmode="decimal"
        name="annualRate"
        pattern="[0-9]+([.,][0-9]+)?"
        maxlength="20"
        bind:value={rate}
      />
    </label>
    {#if type === 'deposit'}
      <label>
        {$translate('accounts.term')}
        <input
          type="number"
          inputmode="numeric"
          name="termMonths"
          min="1"
          step="1"
          max={maxTermMonths(openedOn)}
          value={termMonths}
          on:input={(event) => changeTerm(event.currentTarget.valueAsNumber)}
        />
      </label>
      <label>
        {$translate('accounts.opened_on')}
        <input
          type="date"
          name="openedOn"
          max="9999-12-31"
          value={openedOn}
          on:input={(event) => changeStart(event.currentTarget.value)}
        />
      </label>
      <label>
        {$translate('accounts.matures_on')}
        <input
          type="date"
          name="maturesOn"
          max="9999-12-31"
          value={maturesOn}
          aria-invalid={invalidOrder}
          on:input={(event) => changeEnd(event.currentTarget.value)}
          use:validateEnd={invalidOrder ? $translate('accounts.date_order') : ''}
        />
      </label>
      <div class="hint" class:error={invalidOrder} aria-live="polite">
        {$translate(invalidOrder ? 'accounts.date_order' : 'accounts.date_help')}
      </div>
    {/if}
  </div>
  {#if type === 'deposit'}
    <Checkbox bind:checked={autoRenew} label={$translate('accounts.auto_renew')} />
  {/if}
{/if}

<style>
  .type-currency {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(8.25rem, 2fr);
    gap: 0.75rem;
  }
  .fields {
    display: grid;
    gap: 0.875rem 0.75rem;
  }
  .paired {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  label {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 0.45rem;
    min-width: 0;
  }
  .type-picker,
  input {
    width: 100%;
    min-width: 0;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
    background: var(--header-background-color);
    color: var(--primary-text-color);
    font: inherit;
  }
  .type-picker {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    flex-grow: 1;
    padding: 0.45rem 0.625rem;
    overflow-wrap: anywhere;
  }
  .arrow {
    display: flex;
    flex-shrink: 0;
  }
  /* Let long names wrap while retaining the platform's native selection menu. */
  select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    font: inherit;
    opacity: 0;
    cursor: pointer;
  }
  input:focus-visible,
  .type-picker:has(select:focus-visible) {
    outline: 2px solid var(--active-color);
  }
  input[type='date'] {
    -webkit-appearance: none;
    appearance: none;
    padding: 0 0.45rem;
  }
  input::-webkit-date-and-time-value {
    text-align: left;
  }
  :global(body.dark-mode) input,
  :global(body.dark-mode) select {
    color-scheme: dark;
  }
  .hint {
    grid-column: 1 / -1;
    color: var(--secondary-text-color);
    font-size: 0.875rem;
    margin-top: -0.5rem;
  }
  .error {
    color: var(--red-color);
  }
  @media (max-width: 359px) {
    .paired {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
