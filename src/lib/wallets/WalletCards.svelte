<script lang="ts">
  import WalletOwner from './WalletOwner.svelte';
  import WalletIcon from './WalletIcon.svelte';
  import { tick, onDestroy } from 'svelte';
  import { afterNavigate, goto } from '$app/navigation';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import type { Participant, VirtualWallet } from '#lib/data/interfaces.js';
  import { settingsStore } from '#lib/data/settings.js';
  import { translate } from '#lib/translate/index.js';
  import WalletGoalProgress from './WalletGoalProgress.svelte';
  import WalletOptionsButton from './WalletOptionsButton.svelte';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { formatDebtMoney } from '#lib/debts/formatMoney.js';

  export let wallets: VirtualWallet[];
  export let participants: Participant[];
  export let selectedId: string | undefined;
  export let currencies: string[];
  export let unallocatedHidden = false;
  export let unallocatedBalances: { currency: string; amount: number }[] = [];
  export let getBalance: (walletId: string, currency: string) => number;
  let container: HTMLDivElement;
  let previousId: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let navigating = false;
  afterNavigate(() => {
    clearTimeout(timer);
    navigating = false;
  });
  function linkClick(event: MouseEvent) {
    if ((event.target as Element).closest('a')) {
      clearTimeout(timer);
      navigating = true;
    }
  }
  let locallyHidden: Record<string, boolean> = {};
  $: align(selectedId, container);
  async function align(id: string | undefined, element: HTMLDivElement) {
    if (!element || id === undefined || id === previousId) return;
    previousId = id;
    await tick();
    const card = Array.from(element.querySelectorAll<HTMLElement>('[data-id]')).find((item) => item.dataset.id === id);
    if (card)
      element.scrollTo({ left: card.offsetLeft - (element.clientWidth - card.clientWidth) / 2, behavior: 'instant' });
  }
  function scroll() {
    clearTimeout(timer);
    if (navigating) return;
    timer = setTimeout(async () => {
      const cards = Array.from(container.querySelectorAll<HTMLElement>('[data-id]'));
      const center = container.scrollLeft + container.clientWidth / 2;
      const closest = cards.reduce<HTMLElement | null>(
        (best, card) =>
          !best ||
          Math.abs(card.offsetLeft + card.clientWidth / 2 - center) <
            Math.abs(best.offsetLeft + best.clientWidth / 2 - center)
            ? card
            : best,
        null,
      );
      const id = closest?.dataset.id;
      if (id !== undefined && id !== selectedId) {
        navigating = true;
        try {
          await goto(id === '' ? '/wallets?unallocated=1' : `/wallets?wallet=${encodeURIComponent(id)}`, {
            reset: false,
            replace: true,
          });
        } finally {
          navigating = false;
        }
      }
    }, 150);
  }
  onDestroy(() => clearTimeout(timer));
</script>

<div
  class="cards"
  bind:this={container}
  on:scroll={scroll}
  on:click|capture={linkClick}
  role="presentation"
  data-testId="WalletCards"
>
  {#each wallets as wallet (wallet.id)}
    <div class="card" data-id={wallet.id} data-testId="WalletCard">
      <div class="card-content">
        <div class="card-heading">
          <WalletIcon {wallet} padding={0.5} />
          <a class="name" href={`/wallets?wallet=${wallet.id}`}
            ><span>{wallet.name}</span><span class="owner"
              ><WalletOwner
                personal={!!wallet.participantId}
                name={wallet.participantId
                  ? participants.find((person) => person.id === wallet.participantId)?.name
                  : $translate('wallets.shared')}
              /></span
            ></a
          >
          <WalletOptionsButton {wallet} />
        </div>
        <button
          type="button"
          class="balance"
          aria-label={$translate(
            $settingsStore.hideBalances || locallyHidden[wallet.id] ? 'accounts.show_balance' : 'accounts.hide_balance',
          )}
          on:click={() => (locallyHidden = { ...locallyHidden, [wallet.id]: !locallyHidden[wallet.id] })}
        >
          {#each currencies.filter((currency) => getBalance(wallet.id, currency) !== 0 || currencies.length === 1) as currency (currency)}<span
              data-testId="WalletBalance"
              >{#if $settingsStore.hideBalances || locallyHidden[wallet.id]}<HiddenMoney
                  {currency}
                  size="lg"
                />{:else}{formatDebtMoney(getBalance(wallet.id, currency), { currency })}{/if}</span
            >{/each}
          {#if currencies.length > 1 && currencies.every((currency) => getBalance(wallet.id, currency) === 0)}<span
              data-testId="WalletBalance"
              >{#if $settingsStore.hideBalances || locallyHidden[wallet.id]}<HiddenMoney size="lg" />{:else}0{/if}</span
            >{/if}
        </button>
        {#if wallet.goal}<WalletGoalProgress
            compact
            goal={wallet.goal}
            balances={currencies.map((currency) => ({ currency, amount: getBalance(wallet.id, currency) }))}
            hidden={$settingsStore.hideBalances || locallyHidden[wallet.id]}
          />{/if}
        <div class="footer">
          {#if !wallet.archived}<a href={`/wallets/transfer?wallet=${encodeURIComponent(wallet.id)}`}
              >{$translate('wallets.transfer')}</a
            >
            <a href={`/wallets/transfer?wallet=${encodeURIComponent(wallet.id)}&type=conversion`}
              >{$translate('wallets.convert')}</a
            >{:else}<span class="owner">{$translate('accounts.archived')}</span>{/if}
        </div>
      </div>
    </div>
  {/each}
  <div class="card" data-id="" data-testId="UnallocatedCard">
    <div class="card-content">
      <div class="card-heading">
        <span class="wallet-icon"><Icon name="mdi:wallet-outline" padding={0.5} /></span>
        <a class="name" href="/wallets?unallocated=1"
          ><span>{$translate('wallets.unallocated')}</span><span class="owner"
            >{$translate('wallets.unallocated_hint')}</span
          ></a
        >
      </div>
      <button
        type="button"
        class="balance"
        aria-label={$translate(
          $settingsStore.hideBalances || unallocatedHidden ? 'accounts.show_balance' : 'accounts.hide_balance',
        )}
        on:click={() => (unallocatedHidden = !unallocatedHidden)}
      >
        {#each unallocatedBalances.filter((value) => value.amount !== 0 || unallocatedBalances.length === 1) as value (value.currency)}
          <span data-testId="UnallocatedBalance"
            >{#if $settingsStore.hideBalances || unallocatedHidden}<HiddenMoney
                currency={value.currency}
                size="lg"
              />{:else}{formatDebtMoney(value.amount, { currency: value.currency })}{/if}</span
          >
        {/each}
        {#if !unallocatedBalances.length || (unallocatedBalances.length > 1 && unallocatedBalances.every((value) => value.amount === 0))}<span
            data-testId="UnallocatedBalance"
            >{#if $settingsStore.hideBalances || unallocatedHidden}<HiddenMoney size="lg" />{:else}0{/if}</span
          >{/if}
      </button>
      <div class="footer">
        {#if wallets.some((wallet) => !wallet.archived)}<a href="/wallets/transfer?wallet="
            >{$translate('wallets.transfer')}</a
          >{:else}<a href="/wallets/create">{$translate('wallets.new')}</a>{/if}
      </div>
    </div>
  </div>
</div>

<style>
  .cards {
    padding: 1rem;
    min-width: 100%;
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    gap: 1rem;
    position: relative;
  }
  .cards::-webkit-scrollbar {
    display: none;
  }
  .card {
    scroll-snap-align: center;
    flex-shrink: 0;
    height: 15rem;
    display: flex;
    width: 25rem;
    max-width: 100%;
    border-radius: 2rem;
    box-sizing: border-box;
    border: 1px solid var(--border-color);
    background: var(--header-background-color);
    position: relative;
    box-shadow: 4px 4px 8px 0 rgba(127, 127, 127, 0.1);
  }
  .card-content {
    width: 100%;
    flex: 1;
    padding: 1rem;
    gap: 0.25rem;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
  }
  .card-heading {
    flex-shrink: 0;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .wallet-icon {
    border-radius: 100%;
    background: var(--background-color);
  }
  .name {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    text-decoration: none;
    color: var(--primary-text-color);
  }
  .name span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .owner {
    color: var(--secondary-text-color);
    font-size: 0.9rem;
  }

  .balance {
    min-height: 0;
    overflow-y: auto;
    max-width: 100%;
    border: 0;
    padding: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    font-size: 1.2rem;
    font-variant-numeric: tabular-nums;
  }
  .footer {
    min-height: 2.5rem;
    flex-shrink: 0;
    display: flex;
    align-items: center;
  }
  .footer a {
    color: var(--active-color);
    text-decoration: none;
    padding: 0.5rem;
  }
  @media (min-width: 27rem) {
    .card:first-child {
      margin-left: calc((100% - 25rem) / 2);
    }
    .card:last-child {
      margin-right: calc((100% - 25rem) / 2);
    }
  }
</style>
