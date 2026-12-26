<script lang="ts">
  import { getAccountIconBackground, getAccountIconForeground } from '#lib/accountIconColor.js';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { walletsStore } from '#lib/data/wallets.js';
  export let hidden = false;
  import { selectedParticipantStore } from '#lib/data/participants.js';
  import { settingsStore } from '#lib/data/settings.js';
  import { translate } from '#lib/translate/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { formatDebtMoney } from '#lib/debts/formatMoney.js';
  import { orderedItems } from './calculations.js';
  import { unallocatedOverviewStore } from './overview.js';
</script>

<section class="breakdown" data-testId="UnallocatedDetails">
  <h3>{$translate('wallets.by_account')}</h3>
  <p class="hint intro">{$translate('wallets.account_breakdown_hint')}</p>
  {#if !$unallocatedOverviewStore.length}<p class="hint">{$translate('accounts.no_data')}</p>{/if}
  {#each $unallocatedOverviewStore as group (group.currency)}
    <details data-testId="UnallocatedCurrency" data-currency={group.currency}>
      <summary>
        <span>{group.currency}</span>
        <span class="total"
          >{#if $settingsStore.hideBalances || hidden}<HiddenMoney currency={group.currency} />{:else}{formatDebtMoney(
              group.amount,
              { currency: group.currency },
            )}{/if}</span
        >
        <span class="chevron"><Icon name="mdi:chevron-right" size={1.25} /></span>
      </summary>
      <div class="accounts">
        {#each orderedItems( group.accounts.map( (row) => ({ ...row, id: row.account.id }) ), $selectedParticipantStore?.accountsOrder ).filter((row) => row.amount !== 0) as row (row.id)}
          <div class="account" data-testId="UnallocatedAccount" data-account-id={row.id}>
            <span class="account-icon" style:background={getAccountIconBackground(row.account.color)}
              ><Icon
                color={getAccountIconForeground(row.account.color)}
                name={row.account.icon || 'mdi:credit-card-outline'}
                size={1.25}
                padding={0.5}
              /></span
            >
            <span class="name">{row.account.name}</span>
            <span class="money" class:negative={!hidden && !$settingsStore.hideBalances && row.amount < 0}
              >{#if $settingsStore.hideBalances || hidden}<HiddenMoney
                  currency={group.currency}
                />{:else}{formatDebtMoney(row.amount, { currency: group.currency })}{/if}</span
            >
          </div>
        {/each}
        {#if group.unattributed !== 0}
          <div class="account" data-testId="UnallocatedUnattributed">
            <span class="account-icon"><Icon name="mdi:help-circle-outline" size={1.25} padding={0.5} /></span>
            <span class="name">{$translate('wallets.without_account')}</span>
            <span class="money" class:negative={!hidden && !$settingsStore.hideBalances && group.unattributed < 0}
              >{#if $settingsStore.hideBalances || hidden}<HiddenMoney
                  currency={group.currency}
                />{:else}{formatDebtMoney(group.unattributed, { currency: group.currency })}{/if}</span
            >
          </div>
          <p class="hint">{$translate('wallets.without_account_hint')}</p>
        {:else if group.accounts.every((row) => row.amount === 0)}
          <p class="hint">
            {$translate(hidden || $settingsStore.hideBalances ? 'privacy.hidden_amount' : 'wallets.all_distributed')}
          </p>
        {/if}
        {#if $walletsStore.some((wallet) => !wallet.archived)}<a
            class="transfer-link"
            href={`/wallets/transfer?wallet=&currency=${encodeURIComponent(group.currency)}`}
            >{$translate('wallets.transfer')}</a
          >{/if}
      </div>
    </details>
  {/each}
</section>

<style>
  .breakdown {
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  h3 {
    font-size: 1.2rem;
    font-weight: 400;
    margin: 0 0 0.25rem;
  }
  details {
    border: 1px solid var(--border-color);
    border-radius: 1rem;
    background: var(--header-background-color);
    overflow: hidden;
  }
  summary {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    list-style: none;
    cursor: pointer;
    padding: 1rem;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .total {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }
  .chevron {
    display: inline-flex;
    transition: transform 0.15s;
  }
  details[open] .chevron {
    transform: rotate(90deg);
  }
  .accounts {
    padding: 0 0.75rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .account {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    padding: 0.25rem 0;
  }
  .account-icon {
    display: inline-flex;
    border-radius: 50%;
    background: var(--background-color);
    flex-shrink: 0;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .money {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .negative {
    color: var(--red-color);
  }
  .transfer-link {
    color: var(--active-color);
    margin: 0.5rem 0.25rem 0;
  }
  .hint.intro {
    margin: 0;
  }
  .hint {
    font-size: 0.85rem;
    color: var(--secondary-text-color);
    margin: 0.5rem 0.25rem 0;
  }
</style>
