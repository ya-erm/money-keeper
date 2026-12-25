<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import Modal from '@ya-erm/svelte-ui/Modal';
  import type { estimateInterest } from '#lib/data/accountProduct.js';
  import { translate } from '#lib/translate/index.js';
  import { fitDialogToViewport } from '#lib/ui/fitDialogToViewport.js';
  import { subScreenHistory } from '#lib/ui/layout/subScreenHistory.js';
  import { formatMoney } from '#lib/utils/formatMoney.js';

  export let estimate: NonNullable<ReturnType<typeof estimateInterest>>;
  export let rateLabel: string;
  export let period: string;
  export let balance: number;
  export let currency: string;
  export let onClose: () => void;
</script>

<Modal id="account-interest" opened={true} {onClose} width={21}>
  <!-- svelte-ignore a11y_autofocus (Keep the initial focus on the dialog title.) -->
  <h2 slot="header" id="account-interest.header" tabindex="-1" autofocus>{$translate('accounts.estimate')}</h2>
  <div class="estimate" use:subScreenHistory={onClose} use:fitDialogToViewport>
    {#if estimate.type === 'missingTerm'}
      <p>{$translate('accounts.estimate_term')}</p>
    {:else}
      <div class="result">
        <span>{$translate(estimate.type === 'deposit' ? 'accounts.at_maturity' : 'accounts.monthly_income')}</span>
        <strong>{formatMoney(estimate.type === 'deposit' ? estimate.total : estimate.monthly, { currency })}</strong>
        <span>{[rateLabel, period].filter(Boolean).join(' · ')}</span>
      </div>
      <dl>
        <dt>{$translate('accounts.current_balance')}</dt>
        <dd>{formatMoney(balance, { currency })}</dd>
        {#if estimate.type === 'deposit'}
          <dt>{$translate('accounts.term_income')}</dt>
          <dd>{formatMoney(estimate.interest, { currency, withSign: true })}</dd>
          <dt>{$translate('accounts.monthly_income')}</dt>
          <dd>{formatMoney(estimate.monthly, { currency })}</dd>
        {/if}
        <dt>{$translate(estimate.type === 'deposit' ? 'accounts.annualized_income' : 'accounts.annual_income')}</dt>
        <dd>{formatMoney(estimate.annual, { currency })}</dd>
      </dl>
      <p>
        {#if estimate.type === 'deposit' && estimate.days}
          {$translate('accounts.estimate_days', { values: { days: estimate.days } })}
        {/if}
        {$translate('accounts.estimate_note')}
      </p>
    {/if}
    <Button text={$translate('common.close')} onClick={onClose} />
  </div>
</Modal>

<style>
  h2 {
    margin: 0 0 1rem;
    font-size: 1rem;
    font-weight: 600;
    outline: none;
    text-align: center;
  }
  .estimate {
    display: grid;
    gap: 1rem;
    font-size: 1rem;
    line-height: 1.35;
    text-align: left;
    color: var(--primary-text-color);
    cursor: auto;
  }
  .result {
    display: grid;
    gap: 0.25rem;
    text-align: center;
    border-block: 1px solid var(--border-color);
    padding-block: 0.875rem;
  }
  strong {
    font-size: 1.5rem;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  dl {
    display: grid;
    grid-template-columns: minmax(0, 1fr) fit-content(58%);
    align-items: baseline;
    gap: 0.5rem;
    margin: 0;
  }
  dd {
    font-weight: 500;
    text-align: right;
    margin: 0;
    overflow-wrap: anywhere;
  }
  p,
  .result span {
    font-size: 0.875rem;
    color: var(--secondary-text-color);
    margin: 0;
  }
</style>
