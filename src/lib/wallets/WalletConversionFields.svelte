<script lang="ts">
  import CurrencyField from '#lib/currencies/CurrencyField.svelte';
  import { currencyRatesStore, settingsStore } from '#lib/data/index.js';
  import { formatDebtMoney } from '#lib/debts/formatMoney.js';
  import { translate } from '#lib/translate/index.js';
  import WalletAccountField from './WalletAccountField.svelte';
  import WalletSelector from './WalletSelector.svelte';
  import { walletOverviewStore } from './overview.js';
  import { savingsConversionRate } from './savingsGoal.js';
  import { convertedAmount, suggestConversion, type ConversionDraft } from './conversion.js';

  export let draft: ConversionDraft;
  export let disabled = false;

  $: same = draft.currency && draft.currency.toUpperCase() === draft.targetCurrency.toUpperCase();
  $: rate =
    draft.currency && draft.targetCurrency && !same
      ? savingsConversionRate($currencyRatesStore, draft.currency, draft.targetCurrency)
      : null;

  function chooseWallet(walletId: string) {
    if (walletId === draft.walletId) return;
    draft = suggestConversion(
      walletId,
      $walletOverviewStore.get(walletId) ?? [],
      draft.currency,
      $currencyRatesStore,
      !!$settingsStore.hideBalances,
    );
  }
  function chooseCurrency(source: boolean, value: string) {
    if (value === (source ? draft.currency : draft.targetCurrency)) return;
    if (source) {
      draft.currency = value;
      draft.sourceAccountId = undefined;
      draft.amount = undefined;
    } else {
      draft.targetCurrency = value;
      draft.targetAccountId = undefined;
      draft.targetAmount = undefined;
    }
    draft.useRate = true;
    const nextRate = savingsConversionRate($currencyRatesStore, draft.currency, draft.targetCurrency);
    if (!nextRate || draft.currency === draft.targetCurrency) return;
    recalculate(!source, nextRate);
  }
  function recalculate(fromSource: boolean, multiplier: number) {
    if (fromSource) draft.targetAmount = convertedAmount(draft.amount, multiplier, draft.targetCurrency);
    else draft.amount = convertedAmount(draft.targetAmount, 1 / multiplier, draft.currency);
  }
  function changeAmount(source: boolean, value: number) {
    if (source) draft.amount = Number.isFinite(value) ? value : undefined;
    else draft.targetAmount = Number.isFinite(value) ? value : undefined;
    if (draft.useRate && rate) recalculate(source, rate);
  }
</script>

<WalletSelector
  name="conversion-wallet"
  label={$translate('wallets.wallet')}
  walletId={draft.walletId}
  allowUnallocated={false}
  testId="ConversionWalletSelect"
  {disabled}
  onSelect={chooseWallet}
/>

{#each [true, false] as source (source)}
  {@const currency = source ? draft.currency : draft.targetCurrency}
  <div class="amount-row">
    <label>
      {$translate(source ? 'wallets.from' : 'wallets.to')}
      <input
        type="number"
        step="any"
        min="0"
        inputmode="decimal"
        required
        {disabled}
        name={source ? 'conversion-debit' : 'conversion-credit'}
        value={source ? draft.amount : draft.targetAmount}
        on:input={(event) => changeAmount(source, event.currentTarget.valueAsNumber)}
      />
    </label>
    <CurrencyField
      name={source ? 'conversion-source' : 'conversion-target'}
      label={$translate('accounts.currency')}
      bind:value={() => (source ? draft.currency : draft.targetCurrency), (value) => chooseCurrency(source, value)}
      iconSize={1.5}
      placeholderIcon="ic:outline-currency-exchange"
      {disabled}
    />
  </div>
  {#if currency}
    <WalletAccountField
      name={source ? 'conversion-source-account' : 'conversion-target-account'}
      testId={source ? 'ConversionSourceAccountSelect' : 'ConversionTargetAccountSelect'}
      label={$translate('wallets.currency_account', { values: { currency } })}
      {currency}
      bind:accountId={draft[source ? 'sourceAccountId' : 'targetAccountId']}
    />
  {/if}
{/each}
{#if same}
  <small class="error">{$translate('wallets.invalid_conversion')}</small>
{:else if rate}
  <label class="rate">
    <input
      type="checkbox"
      checked={draft.useRate}
      {disabled}
      on:change={(event) => {
        draft.useRate = event.currentTarget.checked;
        if (draft.useRate && rate) recalculate(!draft.targetAmount, rate);
      }}
    />
    {$translate('wallets.use_rate')} 1 {draft.currency} = {Number(rate.toPrecision(8))}
    {draft.targetCurrency}
  </label>
{:else if draft.currency && draft.targetCurrency}
  <small>{$translate('wallets.manual_conversion')}</small>
{/if}
<small>
  {#if !same && draft.currency && draft.targetCurrency && draft.amount && draft.amount > 0 && draft.targetAmount && draft.targetAmount > 0}
    {$translate('wallets.conversion_effect', {
      values: {
        debit: formatDebtMoney(draft.amount, { currency: draft.currency, withSign: true }),
        credit: formatDebtMoney(-draft.targetAmount, { currency: draft.targetCurrency }),
      },
    })}
  {/if}
  {$translate('wallets.conversion_hint')}
</small>

<style>
  .amount-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(8rem, 42%);
    gap: 0.5rem;
  }
  .amount-row label {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }
  input[type='number'] {
    width: 100%;
    box-sizing: border-box;
    min-height: 2.75rem;
    padding: 0.6rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border-color);
    color: var(--primary-text-color);
    background: var(--header-background-color);
    font: inherit;
  }
  .rate {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .rate input {
    margin: 0;
    width: 1.15rem;
    height: 1.15rem;
    accent-color: var(--active-color);
  }
  small {
    color: var(--secondary-text-color);
    font-size: 0.875rem;
  }
  .error {
    color: var(--red-color);
  }
</style>
