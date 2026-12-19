<script lang="ts">
  import CurrencyIcon from './CurrencyIcon.svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { translate } from '#lib/translate/index.js';
  import CurrencyPicker from './CurrencyPicker.svelte';

  export let name: string;
  export let label: string;
  export let value = '';
  export let compact = false;
  export let clearable = false;
  export let disabled = false;
  export let placeholderIcon: string | undefined = undefined;
  export let iconSize: number | undefined = undefined;
  let picking = false;
</script>

<div class="field">
  <span>{label}</span>
  <input type="hidden" {name} {value} />
  <button
    type="button"
    class:compact
    {disabled}
    aria-label={value ? `${label}: ${value}` : label}
    aria-haspopup="dialog"
    aria-expanded={picking}
    data-testId="CurrencyField"
    data-field={name}
    on:click={() => (picking = true)}
  >
    <span class="currency-value">
      <CurrencyIcon code={value} {placeholderIcon} size={iconSize} />
      <span>{value || $translate(compact ? 'common.select' : 'currencies.select')}</span>
    </span>
    <Icon name="mdi:chevron-right" size={1.2} />
  </button>
</div>
{#if picking}
  <CurrencyPicker
    currency={value}
    title={label}
    {clearable}
    onSelect={(code) => {
      value = code;
    }}
    onClose={() => (picking = false)}
  />
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    min-width: 0;
  }
  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    min-height: 2.75rem;
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
    padding: 0.45rem 0.75rem;
    font: inherit;
    color: var(--primary-text-color);
    text-align: start;
    background: var(--header-background-color);
    cursor: pointer;
  }
  button.compact {
    flex-grow: 1;
    gap: 0.25rem;
    padding-inline: 0.5rem;
  }
  .compact .currency-value {
    gap: 0.3rem;
  }
  .currency-value {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 0.45rem;
    overflow-wrap: anywhere;
  }
</style>
