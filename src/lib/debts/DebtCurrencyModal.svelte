<script lang="ts">
  import CurrencyPicker from '#lib/currencies/CurrencyPicker.svelte';
  import { membersService, memberSettingsStore } from '#lib/data/members.js';
  import { translate } from '#lib/translate/index.js';

  export let currency: string;
  export let suggestions: string[] = [];
  export let onSelect: (currency: string) => void;
  export let onClose: () => void;

  async function select(code: string) {
    await membersService.updateSettings({ lastDebtCurrency: code });
    onSelect(code);
  }
</script>

<CurrencyPicker
  {currency}
  title={$translate('debts.currency')}
  suggestions={[...suggestions, $memberSettingsStore?.lastDebtCurrency ?? '']}
  onSelect={select}
  {onClose}
/>
