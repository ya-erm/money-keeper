<script lang="ts">
  import CurrencyPicker from '#lib/currencies/CurrencyPicker.svelte';
  import { memberSettingsStore, membersService } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';

  export let opened: boolean;
  export let anotherCurrency: string | null;

  async function select(code: string) {
    const value = code || null;
    if (value !== $memberSettingsStore?.lastAnotherCurrency) {
      await membersService.updateSettings({ lastAnotherCurrency: value });
    }
    anotherCurrency = value;
  }
</script>

{#if opened}
  <CurrencyPicker
    currency={anotherCurrency ?? ''}
    title={$translate('transactions.another_currency')}
    suggestions={[$memberSettingsStore?.lastAnotherCurrency ?? '']}
    clearable
    onSelect={select}
    onClose={() => (opened = false)}
  />
{/if}
