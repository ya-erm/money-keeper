<script lang="ts">
  import WalletOwner from './WalletOwner.svelte';
  import { walletOwnerName } from './owners.js';
  import WalletIcon from './WalletIcon.svelte';
  import type { VirtualWallet } from '#lib/data/interfaces.js';
  import { settingsStore } from '#lib/data/settings.js';
  import { translate } from '#lib/translate/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { formatDebtMoney } from '#lib/debts/formatMoney.js';
  import WalletGoalProgress from './WalletGoalProgress.svelte';
  import WalletOptionsButton from './WalletOptionsButton.svelte';

  export let unallocated = false;
  $: href = unallocated ? '/wallets?unallocated=1' : `/wallets?wallet=${encodeURIComponent(wallet.id)}`;
  export let wallet: VirtualWallet;
  $: ownerName = $walletOwnerName(wallet);
  export let balances: { currency: string; amount: number }[];
  $: nonzero = balances.filter((balance) => balance.amount !== 0 || balances.length === 1);
</script>

<article class="wallet-card" data-testId={unallocated ? 'UnallocatedCard' : 'WalletCard'} data-id={wallet.id}>
  <div class="heading">
    <WalletIcon {wallet} size={1.25} padding={0.25} />
    <a class="name" {href}>
      <strong>{wallet.name}</strong>
      {#if unallocated}
        <span class="hint">{$translate('wallets.unallocated_hint')}</span>
      {:else if ownerName}
        <span class="hint"><WalletOwner personal={!!wallet.participantId} name={ownerName} /></span>
      {/if}
    </a>
    {#if !unallocated}<WalletOptionsButton {wallet} from="settings" />{/if}
  </div>
  <a class="balances" {href}>
    {#each nonzero as balance (balance.currency)}<span
        class="wallet-money"
        data-testId={unallocated ? 'UnallocatedBalance' : undefined}
        class:overdrawn={balance.amount < 0}
      >
        {#if $settingsStore.hideBalances}<HiddenMoney currency={balance.currency} />{:else}{formatDebtMoney(
            balance.amount,
            { currency: balance.currency },
          )}{/if}
      </span>{/each}
    {#if !nonzero.length}<span class="wallet-money"
        >{#if $settingsStore.hideBalances}<HiddenMoney />{:else}0{/if}</span
      >{/if}
  </a>
  {#if unallocated}<a class="transfer" href="/wallets/transfer?wallet=&from=settings"
      >{$translate('wallets.transfer')}</a
    >{/if}
  {#if wallet.goal}<WalletGoalProgress goal={wallet.goal} {balances} hidden={$settingsStore.hideBalances} />{/if}
  {#if wallet.archived}<span class="hint">{$translate('accounts.archived')}</span>{/if}
</article>

<style>
  .wallet-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    border: 1px solid var(--border-color);
    border-radius: 1rem;
    padding: 1rem;
    color: var(--primary-text-color);
    background: var(--header-background-color);
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .heading :global(.options) {
    position: absolute;
    top: -0.5rem;
    right: -0.5rem;
  }
  .heading {
    position: relative;
    padding-right: 1.5rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    justify-content: space-between;
  }
  .name,
  .balances {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    color: inherit;
    text-decoration: none;
    min-width: 0;
  }
  .name {
    flex: 1;
  }
  .hint {
    color: var(--secondary-text-color);
    font-size: 0.85rem;
  }
  .wallet-money {
    font-size: 1.2rem;
    font-variant-numeric: tabular-nums;
  }
  .transfer {
    align-self: flex-end;
    margin-top: 0.5rem;
    color: var(--active-color);
  }
  .overdrawn {
    color: var(--red-color);
  }
</style>
