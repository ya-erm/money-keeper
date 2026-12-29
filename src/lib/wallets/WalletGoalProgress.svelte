<script lang="ts">
  import type { WalletSavingsGoal } from '#lib/data/interfaces.js';
  import { currencyRatesStore } from '#lib/data/currencyRates.js';
  import { activeLocale, translate } from '#lib/translate/index.js';
  import { formatDebtMoney } from '#lib/debts/formatMoney.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { savingsGoalProgress } from './savingsGoal.js';

  export let goal: WalletSavingsGoal;
  export let balances: { currency: string; amount: number }[];
  export let hidden = false;
  export let compact = false;
  $: progress = savingsGoalProgress(goal, balances, $currencyRatesStore);
  $: due =
    progress && goal.targetDate
      ? new Intl.DateTimeFormat($activeLocale ?? 'en-US', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
          .formatToParts(new Date(`${goal.targetDate}T00:00:00Z`))
          .filter((part, index, parts) => part.type !== 'literal' || index !== parts.length - 1)
          .map((part) => part.value)
          .join('')
      : '';
</script>

{#if progress}
  <div class="goal" class:compact data-testId="WalletGoalProgress" class:reached={!hidden && progress.reached}>
    <div class="caption">
      <span
        >{$translate('wallets.goal')}: {#if hidden}<HiddenMoney
            currency={goal.currency}
            size="sm"
          />{:else}{formatDebtMoney(goal.amount, { currency: goal.currency })}{/if}</span
      >
      {#if !hidden && progress.percent !== null}<strong data-testId="WalletGoalPercent">{progress.percent}%</strong
        >{/if}
    </div>
    {#if !hidden}
      {#if progress.percent !== null}
        <progress max="100" value={progress.percent} aria-label={$translate('wallets.goal_progress')}></progress>
        <div class="details">
          <span data-testId="WalletGoalSaved"
            >{$translate('wallets.goal_saved')}: {formatDebtMoney(progress.saved, { currency: goal.currency })}</span
          >
          <span data-testId="WalletGoalRemaining"
            >{#if progress.reached}{$translate('wallets.goal_reached')}{:else}{$translate('wallets.goal_remaining')}: {formatDebtMoney(
                progress.remaining,
                { currency: goal.currency },
              )}{/if}</span
          >
        </div>
      {:else}
        <a class="missing" href="/settings/currency-rates" data-testId="WalletGoalMissingRates"
          >{$translate('wallets.goal_missing_rates')}: {progress.missingCurrencies.join(', ')}</a
        >
      {/if}
    {/if}
    {#if goal.targetDate}
      <time datetime={goal.targetDate}>{$translate('wallets.goal_due')} {due}</time>
    {/if}
  </div>
{/if}

<style>
  .goal {
    width: 100%;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.85rem;
  }
  .goal.compact {
    flex-shrink: 0;
    font-size: 0.75rem;
    line-height: 1.15;
    gap: 0.15rem;
  }
  .compact .caption,
  .compact .details {
    flex-wrap: nowrap;
  }
  .compact .caption > span,
  .compact .details > span,
  .compact .missing {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .compact progress {
    height: 0.3rem;
  }
  .caption,
  .details {
    display: flex;
    justify-content: space-between;
    gap: 0.35rem 0.75rem;
    flex-wrap: wrap;
    align-items: center;
  }
  .caption {
    color: var(--primary-text-color);
  }
  .details,
  time {
    color: var(--secondary-text-color);
  }
  time {
    align-self: flex-end;
    text-align: right;
  }
  .caption strong {
    font-variant-numeric: tabular-nums;
  }
  progress {
    appearance: none;
    width: 100%;
    height: 0.45rem;
    border: 0;
    border-radius: 1rem;
    overflow: hidden;
    background: var(--border-color);
    accent-color: var(--active-color);
  }
  progress::-webkit-progress-bar {
    background: var(--border-color);
    border-radius: 1rem;
  }
  progress::-webkit-progress-value {
    background: var(--active-color);
    border-radius: 1rem;
  }
  progress::-moz-progress-bar {
    background: var(--active-color);
    border-radius: 1rem;
  }
  .reached progress {
    accent-color: var(--green-color);
  }
  .reached progress::-webkit-progress-value {
    background: var(--green-color);
  }
  .reached progress::-moz-progress-bar {
    background: var(--green-color);
  }
  .reached .details {
    color: var(--green-color);
  }
  .missing {
    color: var(--secondary-text-color);
  }
</style>
