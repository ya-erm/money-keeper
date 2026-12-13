<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';
  import Modal from '@ya-erm/svelte-ui/Modal';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import type { CategoryWalletFilter } from '#lib/data/interfaces.js';
  import HeaderButton from '#lib/ui/layout/HeaderButton.svelte';
  import { translate } from '#lib/translate/index.js';
  import AnalyticsBalancesVisibilityButton from '../AnalyticsBalancesVisibilityButton.svelte';
  import { initialWalletFilter, type WalletOption } from '#lib/wallets/distribution.js';

  export let walletsEnabled = false;
  export let options: WalletOption[] = [];
  export let filter: CategoryWalletFilter = initialWalletFilter;
  export let onApply: ((value: CategoryWalletFilter) => Promise<void>) | undefined = undefined;

  const dialogId = 'category-wallet-filter';
  let opened = false;
  let saving = false;
  let draftIds: string[] = [];
  let draftShowDistribution = false;
  $: allSelected = options.every(({ id }) => draftIds.includes(id));
  $: noneSelected = options.every(({ id }) => !draftIds.includes(id));
  $: if (!walletsEnabled) opened = false;

  const open = () => {
    draftIds = filter.selectedIds ?? options.map(({ id }) => id);
    draftShowDistribution = filter.showDistribution;
    opened = true;
  };
  const toggleWallet = (id: string, checked: boolean) => {
    draftIds = checked ? [...draftIds, id] : draftIds.filter((selected) => selected !== id);
  };
  const apply = async () => {
    if (saving) return;
    const selected = options.filter(({ id }) => draftIds.includes(id)).map(({ id }) => id);
    saving = true;
    try {
      await onApply?.({ selectedIds: allSelected ? null : selected, showDistribution: draftShowDistribution });
      opened = false;
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      saving = false;
    }
  };
</script>

<div class="actions">
  {#if walletsEnabled}
    <HeaderButton
      icon={filter.selectedIds === null ? 'mdi:wallet-outline' : 'mdi:wallet'}
      label={$translate('analytics.categories.wallet_filter')}
      onClick={open}
    />
  {/if}
  <AnalyticsBalancesVisibilityButton triState />
</div>

{#if walletsEnabled}
  <Modal id={dialogId} bind:opened width={21}>
    <!-- svelte-ignore a11y_autofocus (Keep the initial dialog focus on its heading.) -->
    <h2 slot="header" id={`${dialogId}.header`} class="filter-heading" tabindex="-1" autofocus>
      {$translate('analytics.categories.wallet_filter')}
    </h2>
    <div class="bulk-actions">
      <Button
        appearance="link"
        text={$translate('common.select_all')}
        disabled={allSelected}
        onClick={() => (draftIds = options.map(({ id }) => id))}
      />
      <Button
        appearance="link"
        text={$translate('analytics.categories.clear_wallet_selection')}
        disabled={noneSelected}
        onClick={() => (draftIds = [])}
      />
    </div>
    <ul class="wallet-options">
      {#each options as option (option.id)}
        <li>
          <Checkbox checked={draftIds.includes(option.id)} onChange={(checked) => toggleWallet(option.id, checked)}>
            <span class="swatch" style:background={option.color} aria-hidden="true"></span>
            <span class="wallet-name">{option.name}</span>
          </Checkbox>
        </li>
      {/each}
    </ul>
    <div class="distribution-option">
      <Checkbox
        label={$translate('analytics.categories.wallet_distribution')}
        checked={draftShowDistribution}
        onChange={(checked) => (draftShowDistribution = checked)}
      />
    </div>
    <div class="grid-col-2 gap-1">
      <Button text={$translate('common.cancel')} color="secondary" disabled={saving} onClick={() => (opened = false)} />
      <Button text={$translate('common.apply')} disabled={saving} onClick={apply} />
    </div>
  </Modal>
{/if}

<style>
  .actions {
    display: flex;
  }
  .filter-heading {
    font-weight: 600;
    font-size: inherit;
    text-align: center;
    margin: 0 0 1rem;
  }
  .filter-heading:focus {
    outline: none;
  }
  .bulk-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
  }
  .wallet-options {
    list-style: none;
    overflow-y: auto;
    max-height: 40dvh;
    padding: 0;
    margin: 0.5rem 0;
  }
  li > :global(label) {
    min-height: 44px;
  }
  .swatch {
    flex: 0 0 0.75rem;
    height: 0.75rem;
    border-radius: 50%;
  }
  .wallet-name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .distribution-option {
    border-top: 1px solid var(--border-color);
    padding: 0.75rem 0 1rem;
  }
</style>
