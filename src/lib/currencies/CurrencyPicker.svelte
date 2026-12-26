<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { accountsStore, currencyRatesStore, memberSettingsStore, operationsStore } from '#lib/data/index.js';
  import { debtRecordsStore } from '#lib/data/debts.js';
  import { participantsStore } from '#lib/data/participants.js';
  import { transferCurrencies } from '#lib/wallets/calculations.js';
  import { walletsStore, walletTransfersStore } from '#lib/data/wallets.js';
  import { activeLocale, translate } from '#lib/translate/index.js';
  import SearchInput from '#lib/ui/SearchInput.svelte';
  import { fitDialogToViewport } from '#lib/ui/fitDialogToViewport.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import HeaderButton from '#lib/ui/layout/HeaderButton.svelte';
  import { subScreenHistory } from '#lib/ui/layout/subScreenHistory.js';
  import { handleError } from '#lib/utils/handleError.js';
  import { isCurrencyCode } from './codes.js';
  import CurrencyIcon from './CurrencyIcon.svelte';
  import {
    currencyAppearance,
    currencyDirectory,
    normalizeCurrencySearch,
    type CurrencyEntry,
    type CustomCurrency,
  } from './directory.js';
  import { isSpecializedCurrencyCode, isWithdrawnCurrency } from './iso4217.js';
  import { customCurrencies, recentCurrencies, rememberCurrency } from './preferences.js';

  export let currency = '';
  export let title: string | undefined = undefined;
  export let suggestions: string[] = [];
  export let clearable = false;
  export let onSelect: (code: string) => void | Promise<void>;
  export let onClose: () => void;

  const tabs = ['fiat', 'crypto'] as const;
  type CurrencyTab = (typeof tabs)[number];
  let tab: CurrencyTab = currencyAppearance(
    currency,
    $customCurrencies.find((item) => item.code === currency),
  ).crypto
    ? 'crypto'
    : 'fiat';
  let dialog: HTMLDialogElement;
  let busy = false;
  let query = '';
  let adding = false;
  let draftCode = '';
  let draftName = '';
  let draftSymbol = '';
  const close = () => dialog.close();

  function showDialog(element: HTMLDialogElement) {
    // Keep the picker outside the parent form and any surrounding modal.
    document.body.append(element);
    element.showModal();
    element.querySelector<HTMLElement>('.picker-title')?.focus({ preventScroll: true });
    return {
      destroy() {
        if (element.open) element.close();
        element.remove();
      },
    };
  }

  $: knownCodes = [
    currency,
    ...suggestions,
    $memberSettingsStore?.currency ?? '',
    ...$recentCurrencies,
    ...$participantsStore.map((item) => item.currency ?? ''),
    ...$accountsStore.map((item) => item.currency),
    ...$currencyRatesStore.flatMap(({ cur1, cur2 }) => [cur1, cur2]),
    ...$operationsStore.flatMap((item) => [
      item.anotherCurrency ?? '',
      ...(item.debt?.shares.map((share) => share.currency ?? '') ?? []),
    ]),
    ...$debtRecordsStore.map((item) => item.currency),
    ...$walletTransfersStore.flatMap(transferCurrencies),
    ...$walletsStore.map((item) => item.goal?.currency ?? ''),
  ];
  $: locale = $activeLocale ?? 'en-US';
  $: directory = currencyDirectory(locale, $customCurrencies, knownCodes);
  $: tabEntries = directory.filter((entry) => entry.crypto === (tab === 'crypto'));
  $: entriesByCode = new Map(tabEntries.map((entry) => [entry.code, entry]));
  $: recent = $recentCurrencies.flatMap((code) => entriesByCode.get(code) ?? []);
  $: preferred = [...new Set([currency, ...suggestions, ...$accountsStore.map((item) => item.currency)])]
    .filter((code) => code && !$recentCurrencies.includes(code))
    .flatMap((code) => entriesByCode.get(code) ?? [])
    .slice(0, 5);
  $: search = normalizeCurrencySearch(query);
  $: shown = tabEntries
    .filter((entry) =>
      search
        ? search.split(/\s+/).every((part) => entry.searchText.includes(part))
        : !recent.includes(entry) && !preferred.includes(entry),
    )
    .sort((a, b) => a.name.localeCompare(b.name, locale) || a.code.localeCompare(b.code));
  $: addLabel = $translate(tab === 'crypto' ? 'currencies.add_crypto' : 'currencies.add');
  $: codeToAdd = draftCode.trim().toUpperCase();
  $: duplicate = directory.some((entry) => entry.code.toUpperCase() === codeToAdd);
  $: withdrawn = isWithdrawnCurrency(codeToAdd);
  $: specialized = isSpecializedCurrencyCode(codeToAdd);
  $: canAdd = isCurrencyCode(codeToAdd) && !duplicate && !withdrawn && !specialized && !!draftName.trim();

  async function select(code: string, custom?: CustomCurrency) {
    if (busy) return;
    busy = true;
    try {
      await onSelect(code);
      if (custom) customCurrencies.update((items) => [...items.filter((item) => item.code !== code), custom]);
      rememberCurrency(code);
      close();
    } catch (error) {
      handleError(error);
    } finally {
      busy = false;
    }
  }

  function startAdding() {
    const candidate = query.trim().toUpperCase();
    draftCode =
      isCurrencyCode(candidate) && !directory.some((entry) => entry.code.toUpperCase() === candidate) ? candidate : '';
    draftName = '';
    draftSymbol = '';
    adding = true;
  }

  function addCustom() {
    if (!canAdd) return;
    void select(codeToAdd, {
      code: codeToAdd,
      name: draftName.trim(),
      symbol: draftSymbol.trim(),
      crypto: tab === 'crypto',
    });
  }

  function goBack() {
    if (busy) return;
    if (adding) adding = false;
    else close();
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      event.preventDefault();
      goBack();
    }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      if (adding) addCustom();
      else if (shown.length === 1) void select(shown[0].code);
    }
  }

  function handleTabKey(event: KeyboardEvent, current: CurrencyTab) {
    const { key } = event;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    tab = key === 'Home' ? 'fiat' : key === 'End' ? 'crypto' : current === 'fiat' ? 'crypto' : 'fiat';
    dialog.querySelector<HTMLButtonElement>(`#currency-tab-${tab}`)?.focus();
  }

  function dismissBackdrop(event: MouseEvent) {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
  }
</script>

{#snippet option(entry: CurrencyEntry)}
  <button
    class="currency-option"
    type="button"
    disabled={busy}
    data-testId="CurrencyOption"
    data-code={entry.code}
    aria-current={entry.code === currency ? 'true' : undefined}
    on:click={() => select(entry.code)}
  >
    <span class="emblem"><CurrencyIcon code={entry.code} appearance={entry} size={1.8} /></span>
    <span class="identity"><span class="name">{entry.name}</span><span class="code">{entry.code}</span></span>
    {#if entry.symbol !== entry.code}<span class="symbol">{entry.symbol}</span>{/if}
    {#if entry.code === currency}<Icon name="mdi:check" size={1.25} />{/if}
  </button>
{/snippet}

<dialog
  bind:this={dialog}
  aria-labelledby="currency-picker-title"
  data-testId="CurrencyPicker"
  use:showDialog
  use:fitDialogToViewport={{ fullScreenOnMobile: true }}
  use:subScreenHistory={close}
  on:close={onClose}
  on:keydown={handleKey}
  on:click={dismissBackdrop}
>
  <header class="picker-header">
    <div class="back-button"><HeaderBackButton onClick={goBack} disabled={busy} /></div>
    <h2 id="currency-picker-title" class="navigation-title picker-title" tabindex="-1">
      {adding ? addLabel : (title ?? $translate('currencies.select'))}
    </h2>
    <div class="add-button">
      {#if adding}
        <HeaderButton
          icon="mdi:check"
          label={$translate('common.add')}
          onClick={addCustom}
          disabled={!canAdd || busy}
        />
      {:else}
        <HeaderButton icon="mdi:plus" label={addLabel} onClick={startAdding} disabled={busy} />
      {/if}
    </div>
  </header>
  <div class="picker">
    {#if adding}
      <div class="custom">
        <label
          >{$translate('currencies.code')}<input name="currency-code" bind:value={draftCode} maxlength={12} /></label
        >
        <label
          >{$translate('currencies.name')}<input name="currency-name" bind:value={draftName} maxlength={60} /></label
        >
        <label>
          {$translate('currencies.symbol')}
          <input name="currency-symbol" bind:value={draftSymbol} maxlength={12} />
        </label>
        {#if duplicate}<p role="status">{$translate('currencies.duplicate')}</p>
        {:else if withdrawn}<p role="status">{$translate('currencies.withdrawn')}</p>
        {:else if specialized}<p role="status">{$translate('currencies.specialized')}</p>{/if}
      </div>
    {:else}
      <div class="tabs" role="tablist" aria-label={$translate('currencies.kind')}>
        {#each tabs as item (item)}
          <button
            type="button"
            id={`currency-tab-${item}`}
            role="tab"
            aria-selected={tab === item}
            aria-controls={`currency-panel-${item}`}
            tabindex={tab === item ? 0 : -1}
            on:click={() => (tab = item)}
            on:keydown={(event) => handleTabKey(event, item)}
            >{$translate(item === 'crypto' ? 'currencies.crypto' : 'currencies.fiat')}</button
          >
        {/each}
      </div>
      <div class="search">
        <SearchInput name="currency-search" label={$translate('currencies.search')} bind:value={query} />
        {#if clearable && currency}
          <Button appearance="link" text={$translate('common.clear')} onClick={() => select('')} disabled={busy} />
        {/if}
      </div>
      {#each tabs as item (item)}
        <div
          class="list"
          id={`currency-panel-${item}`}
          role="tabpanel"
          aria-labelledby={`currency-tab-${item}`}
          hidden={tab !== item}
        >
          {#if tab === item}
            {#if !search && recent.length}
              <div
                class="group"
                data-testId="RecentCurrencies"
                role="group"
                aria-label={$translate('currency_rates.recent_currencies')}
              >
                <h3 class="list-group-title">{$translate('currency_rates.recent_currencies')}</h3>
                {#each recent as entry (entry.code)}{@render option(entry)}{/each}
              </div>
            {/if}
            {#if !search && preferred.length}
              <div class="group" role="group" aria-label={$translate('currencies.suggested')}>
                <h3 class="list-group-title">{$translate('currencies.suggested')}</h3>
                {#each preferred as entry (entry.code)}{@render option(entry)}{/each}
              </div>
            {/if}
            {#if shown.length}
              <div
                class="group"
                role="group"
                aria-label={$translate(tab === 'crypto' ? 'currencies.crypto_directory' : 'currencies.directory')}
              >
                {#if !search}<h3 class="list-group-title">
                    {$translate(tab === 'crypto' ? 'currencies.crypto_directory' : 'currencies.directory')}
                  </h3>{/if}
                {#each shown as entry (entry.code)}{@render option(entry)}{/each}
              </div>
            {:else}<p role="status">{$translate('common.nothing_found')}</p>{/if}
          {/if}
        </div>
      {/each}
    {/if}
  </div>
</dialog>

<style>
  dialog {
    width: 25rem;
    max-width: calc(100vw - 2rem);
    max-height: calc(100dvh - 2rem);
    box-sizing: border-box;
    overflow: auto;
    padding: 1rem;
    border: 1px solid var(--border-color);
    border-radius: 1.5rem;
    background: var(--header-background-color);
    color: var(--primary-text-color);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 30%);
  }
  .picker-header {
    display: grid;
    grid-template-columns: minmax(5.5rem, 1fr) minmax(0, auto) minmax(5.5rem, 1fr);
    align-items: center;
    flex-shrink: 0;
    min-height: 60px;
  }
  .picker-title {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .picker-title:focus {
    outline: none;
  }
  .back-button,
  .add-button {
    display: flex;
  }
  .back-button :global(button) {
    min-height: 44px;
    padding-inline: 0.5rem;
  }
  .add-button {
    justify-content: flex-end;
  }
  .picker-header :global(button:focus-visible) {
    outline: 2px solid var(--active-color);
    outline-offset: -2px;
  }
  .picker,
  .custom,
  label {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }
  label {
    gap: 0.3rem;
  }
  input {
    width: 100%;
    min-width: 0;
    min-height: 2.75rem;
    box-sizing: border-box;
    border-radius: 0.7rem;
    border: 1px solid var(--border-color);
    background: var(--header-background-color);
    color: var(--primary-text-color);
    padding: 0.5rem 0.7rem;
    font: inherit;
  }
  .tabs,
  .search {
    flex-shrink: 0;
  }
  .search {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.25rem;
    padding: 0.2rem;
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
    background: var(--background-color);
  }
  .tabs button {
    min-height: 2rem;
    padding: 0.25rem;
    border: 1px solid transparent;
    border-radius: 0.55rem;
    color: var(--primary-text-color);
    background: transparent;
    font: inherit;
    cursor: pointer;
  }
  .tabs button[aria-selected='true'] {
    border-color: var(--border-color);
    background: var(--header-background-color);
  }
  .tabs button:focus-visible {
    outline: 2px solid var(--active-color);
    outline-offset: -2px;
  }
  .list {
    max-height: min(52dvh, 26rem);
    overflow: auto;
    overscroll-behavior: contain;
  }
  .group + .group {
    margin-top: 0.5rem;
    border-top: 1px solid var(--border-color);
  }
  h3 {
    margin: 0;
    padding: 0.4rem;
  }
  p {
    margin: 0.25rem 0;
  }
  .currency-option {
    width: 100%;
    min-height: 2.75rem;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.45rem;
    border: 0;
    border-radius: 0.5rem;
    color: var(--primary-text-color);
    background: transparent;
    text-align: start;
    font: inherit;
    cursor: pointer;
  }
  .currency-option[aria-current],
  .currency-option:hover {
    background: var(--background-color);
  }
  .currency-option:focus-visible {
    outline-offset: -2px;
  }
  .emblem {
    display: flex;
    flex: none;
  }
  .identity {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .code,
  .symbol {
    font-size: 0.85rem;
    color: var(--secondary-text-color);
  }
  .name,
  .symbol {
    overflow-wrap: anywhere;
  }
  @media (max-width: 767px) {
    dialog[open] {
      display: flex;
      flex-direction: column;
      width: 100vw;
      height: 100dvh;
      padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
      border: 0;
      border-radius: 0;
    }
    dialog::backdrop {
      background: var(--header-background-color, white);
    }
    .picker-header {
      border-bottom: 1px solid var(--border-color);
      padding-inline: env(safe-area-inset-left) env(safe-area-inset-right);
    }
    .picker {
      flex: 1;
      min-height: 0;
      padding: 0.75rem max(1rem, env(safe-area-inset-right)) 1rem max(1rem, env(safe-area-inset-left));
    }
    .list {
      flex: 1;
      min-height: 0;
      max-height: none;
    }
  }
</style>
