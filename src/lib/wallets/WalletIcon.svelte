<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import type { VirtualWallet } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import { getWalletColor, getWalletIconForeground } from './color.js';
  import { isValidSavingsGoal } from './savingsGoal.js';

  export let wallet: Pick<VirtualWallet, 'id' | 'icon' | 'goal' | 'color'>;
  export let size = 1.5;
  export let padding = 0;
  $: background = wallet.id ? getWalletColor(wallet) : undefined;
  $: foreground = background ? getWalletIconForeground(background) : undefined;
</script>

<span class="wallet-icon" class:small={size < 1.5} style:background-color={background} data-testId="WalletIcon">
  <Icon name={wallet.icon || 'mdi:wallet-outline'} {size} {padding} color={foreground} />
  {#if wallet.goal && isValidSavingsGoal(wallet.goal)}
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
    border-radius: 50%;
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
    border-radius: 50%;
    background: var(--header-background-color);
    line-height: 0;
    padding: 0;
    color: var(--primary-text-color);
  }
</style>
