<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';
  import Modal from '@ya-erm/svelte-ui/Modal';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { settingsService } from '#lib/data/index.js';
  import { handleError } from '#lib/utils/index.js';
  import type { CategoryWalletFilter } from '#lib/data/interfaces.js';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { route } from '#lib/routes.js';
  import { translate } from '#lib/translate/index.js';
  import AnalyticsBalancesVisibilityButton from '../AnalyticsBalancesVisibilityButton.svelte';
  import { initialWalletFilter, type WalletOption } from '#lib/wallets/distribution.js';

  export let circular = false;
  export let walletsEnabled = false;
  export let options: WalletOption[] = [];
  export let filter: CategoryWalletFilter = initialWalletFilter;
  export let onColors: (() => void) | undefined = undefined;
  export let onApply: ((value: CategoryWalletFilter) => Promise<void>) | undefined = undefined;

  const dialogId = 'category-wallet-filter';
  let opened = false;
  let saving = false;
  let draftIds: string[] = [];
  let draftShowDistribution = false;
  $: allSelected = options.every(({ id }) => draftIds.includes(id));
  $: noneSelected = options.every(({ id }) => !draftIds.includes(id));
  $: if (!walletsEnabled) opened = false;

  let menuOpen = false;
  // Native dialogs restore focus to the trigger even after a tap in WebKit.
  let pointerInput = false;
  let actions: HTMLDivElement;
  let trigger: HTMLButtonElement;
  function closeMenu() {
    menuOpen = false;
    trigger.focus({ preventScroll: true });
  }
  function selectView(ring: boolean) {
    closeMenu();
    settingsService.updateSettings({ categoryAnalyticsCircular: ring }).catch(handleError);
  }
  function dismiss(event: Event) {
    if (menuOpen && event.target instanceof Node && !actions.contains(event.target)) menuOpen = false;
  }

  const open = () => {
    closeMenu();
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

<svelte:window
  on:pointerdown={(event) => {
    pointerInput = true;
    dismiss(event);
  }}
  on:focusin={dismiss}
  on:keydown={(event) => {
    pointerInput = false;
    if (menuOpen && event.key === 'Escape') closeMenu();
  }}
/>

<div class="actions" bind:this={actions}>
  <button
    type="button"
    class="trigger"
    class:pointer-input={pointerInput}
    aria-label={$translate('analytics.menu')}
    aria-expanded={menuOpen}
    aria-controls="category-actions"
    bind:this={trigger}
    on:click={() => (menuOpen = !menuOpen)}
  >
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d="M3 5.5h18M3 12h18M3 18.5h18" />
    </svg>
    {#if walletsEnabled && filter.selectedIds !== null}<span class="filter-dot"></span>{/if}
  </button>
  <div id="category-actions" class="choices" hidden={!menuOpen}>
    {#each [false, true] as ring (ring)}
      <a
        href={route(ring ? 'analytics.categories.chart' : 'analytics.categories')}
        aria-current={circular === ring ? 'page' : undefined}
        on:click={() => selectView(ring)}
      >
        {#if ring}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" /><path d="M12 3v9l8 4" />
          </svg>
        {:else}
          <Icon name="mdi:format-list-bulleted" size={1.25} />
        {/if}
        {$translate(ring ? 'analytics.ring' : 'analytics.list')}
        {#if circular === ring}<span class="check"><Icon name="mdi:check" size={1.25} /></span>{/if}
      </a>
    {/each}
    {#if onColors}
      <button
        type="button"
        on:click={() => {
          closeMenu();
          onColors?.();
        }}
      >
        <Icon name="mdi:palette-outline" size={1.25} />
        {$translate('categories.colors')}
      </button>
    {/if}
    {#if walletsEnabled}
      <button type="button" on:click={open}>
        <Icon name="mdi:wallet-outline" size={1.25} />
        {$translate('analytics.categories.wallet_filter')}
        {#if filter.selectedIds !== null}<span class="check" aria-hidden="true">{filter.selectedIds.length}</span>{/if}
      </button>
    {/if}
    <AnalyticsBalancesVisibilityButton triState let:icon let:label let:handleClick>
      <button
        type="button"
        on:click={() => {
          handleClick();
          closeMenu();
        }}
      >
        <Icon name={icon} size={1.25} />{label}
      </button>
    </AnalyticsBalancesVisibilityButton>
  </div>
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
    position: relative;
  }
  .actions button,
  .choices a {
    display: flex;
    align-items: center;
    background: transparent;
    border: 0;
    cursor: pointer;
    font: inherit;
    text-align: left;
    text-decoration: none;
    color: inherit;
  }
  .actions .trigger {
    position: relative;
    justify-content: center;
    width: 3.5rem;
    height: 3.5rem;
    color: var(--active-color);
  }
  .trigger.pointer-input:focus {
    outline: none;
  }
  .filter-dot {
    position: absolute;
    top: 0.72rem;
    right: 0.72rem;
    width: 0.48rem;
    height: 0.48rem;
    background: currentColor;
    border: 2px solid var(--header-background-color);
    border-radius: 50%;
  }
  .choices {
    position: absolute;
    z-index: 20;
    top: 100%;
    right: 0.6rem;
    width: min(17rem, 92vw);
    background: var(--header-background-color);
    border: 1px solid var(--border-color);
    border-radius: 1rem;
    box-shadow: 0 0.4rem 1.8rem #0002;
    padding: 0.25rem 0;
    overflow: hidden;
  }
  .choices a,
  .choices button {
    gap: 0.75rem;
    padding: 0.6rem 1rem;
    min-height: 3rem;
    width: 100%;
    box-sizing: border-box;
  }
  .choices a + button {
    border-top: 1px solid var(--border-color);
  }
  .choices a[aria-current],
  .check {
    color: var(--active-color);
  }
  .check {
    display: flex;
    margin-left: auto;
  }
  @media (hover: hover) {
    .choices a:hover,
    .choices button:hover {
      background: var(--background-color);
    }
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
