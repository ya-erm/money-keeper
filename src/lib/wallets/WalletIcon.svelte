<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import type { WalletSavingsGoal } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import { isValidSavingsGoal } from './savingsGoal.js';

  export let icon: string | null | undefined = undefined;
  export let goal: WalletSavingsGoal | undefined = undefined;
  export let size = 1.5;
  export let padding = 0;
</script>

<span class="wallet-icon" class:small={size < 1.5}>
  <Icon name={icon || 'mdi:wallet-outline'} {size} {padding} />
  {#if goal && isValidSavingsGoal(goal)}
    <span class="badge" role="img" aria-label={$translate('wallets.savings_wallet')} data-testId="WalletSavingsBadge">
      <Icon name="mdi:piggy-bank-outline" size={size < 1.5 ? 0.65 : 0.75} />
    </span>
  {/if}
</span>

<style>
  .wallet-icon {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
  }
  .small .badge {
    right: -0.35rem;
    bottom: -0.25rem;
    width: 1.125rem;
    height: 1.125rem;
  }
  .badge {
    position: absolute;
    right: -0.15rem;
    bottom: -0.1rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.25rem;
    height: 1.25rem;
    box-sizing: border-box;
    line-height: 0;
    padding: 0;
    border: 1px solid var(--border-color);
    border-radius: 50%;
    color: var(--primary-text-color);
    background: var(--background-color);
  }
</style>
