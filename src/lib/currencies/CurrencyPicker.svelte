<script lang="ts" module>
  import { addCollection, getIcon } from '@iconify/svelte';

  let circleFlagsLoaded: Promise<boolean> | undefined;

  function loadCircleFlags() {
    return (circleFlagsLoaded ??= import('@iconify-json/circle-flags/icons.json')
      .then(({ default: collection }) => addCollection(collection))
      .catch(() => false));
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { accountsStore, currencyRatesStore, memberSettingsStore, operationsStore } from '#lib/data/index.js';
  import { debtRecordsStore } from '#lib/data/debts.js';
  import { participantsStore } from '#lib/data/participants.js';
  import { walletsStore, walletTransfersStore } from '#lib/data/wallets.js';
  import { activeLocale, translate } from '#lib/translate/index.js';
  import { fitDialogToViewport } from '#lib/ui/fitDialogToViewport.js';
  import { subScreenHistory } from '#lib/ui/layout/subScreenHistory.js';
  import { handleError } from '#lib/utils/handleError.js';
  import { isCurrencyCode } from './codes.js';
  import { currencyDirectory, normalizeCurrencySearch, type CurrencyEntry } from './directory.js';
  import { isWithdrawnCurrency } from './iso4217.js';
  import { customCurrencies, recentCurrencies, rememberCurrency } from './preferences.js';

  export let currency = '';
  export let title: string | undefined = undefined;
  export let suggestions: string[] = [];
  export let clearable = false;
  export let onSelect: (code: string) => void | Promise<void>;
  export let onClose: () => void;

  let dialog: HTMLDialogElement;
  let busy = false;
  let query = '';
  let adding = false;
  let draftCode = '';
  let draftName = '';
  let draftSymbol = '';
  let flagsReady = false;
  const close = () => dialog.close();

  onMount(() => {
    void loadCircleFlags().then((loaded) => (flagsReady = loaded));
  });

  function showDialog(element: HTMLDialogElement) {
    // Keep the picker outside the parent form and any surrounding modal.
    document.body.append(element);
    element.showModal();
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
    ...$walletTransfersStore.map((item) => item.currency),
    ...$walletsStore.map((item) => item.goal?.currency ?? ''),
  ];
  $: locale = $activeLocale ?? 'en-US';
  $: directory = currencyDirectory(locale, $customCurrencies, knownCodes);
  $: entriesByCode = new Map(directory.map((entry) => [entry.code, entry]));
  $: recent = $recentCurrencies.flatMap((code) => entriesByCode.get(code) ?? []);
  $: preferred = [...new Set([currency, ...suggestions, ...$accountsStore.map((item) => item.currency)])]
    .filter((code) => code && !$recentCurrencies.includes(code))
    .flatMap((code) => entriesByCode.get(code) ?? [])
    .slice(0, 5);
  $: search = normalizeCurrencySearch(query);
  $: shown = directory
    .filter((entry) =>
      search
        ? search.split(/\s+/).every((part) => entry.searchText.includes(part))
        : !recent.includes(entry) && !preferred.includes(entry),
    )
    .sort((a, b) => a.name.localeCompare(b.name, locale) || a.code.localeCompare(b.code));
  $: codeToAdd = draftCode.trim().toUpperCase();
  $: duplicate = directory.some((entry) => entry.code.toUpperCase() === codeToAdd);
  $: withdrawn = isWithdrawnCurrency(codeToAdd);
  $: canAdd = isCurrencyCode(codeToAdd) && !duplicate && !withdrawn && !!draftName.trim();

  async function select(code: string, custom?: { code: string; name: string; symbol: string }) {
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
    draftCode = isCurrencyCode(candidate) && !entriesByCode.has(candidate) ? candidate : '';
    draftName = '';
    draftSymbol = '';
    adding = true;
  }

  function addCustom() {
    if (!canAdd) return;
    void select(codeToAdd, { code: codeToAdd, name: draftName.trim(), symbol: draftSymbol.trim() });
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      event.preventDefault();
      if (adding) {
        adding = false;
      } else {
        close();
      }
    }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      if (adding) addCustom();
      else if (shown.length === 1) void select(shown[0].code);
    }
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
    <span class="emblem" aria-hidden="true">
      {#if flagsReady && entry.flag && getIcon(`circle-flags:${entry.flag}`)}
        <span data-testId="CurrencyFlag"><Icon name={`circle-flags:${entry.flag}`} size={1.8} /></span>
      {:else if entry.crypto}<Icon name="mdi:bitcoin" size={1.2} />{:else}<Icon name="mdi:cash" size={1.2} />{/if}
    </span>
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
  <h2 id="currency-picker-title">{title ?? $translate('currencies.select')}</h2>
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
        {:else if withdrawn}<p role="status">{$translate('currencies.withdrawn')}</p>{/if}
      </div>
      <div class="grid-col-2 gap-1">
        <Button text={$translate('common.back')} color="secondary" onClick={() => (adding = false)} />
        <Button text={$translate('common.add')} onClick={addCustom} disabled={!canAdd || busy} />
      </div>
    {:else}
      <input
        type="search"
        name="currency-search"
        aria-label={$translate('currencies.search')}
        placeholder={$translate('currencies.search')}
        bind:value={query}
      />
      <div class="list">
        {#if !search && recent.length}
          <div
            class="group"
            data-testId="RecentCurrencies"
            role="group"
            aria-label={$translate('currency_rates.recent_currencies')}
          >
            <h3>{$translate('currency_rates.recent_currencies')}</h3>
            {#each recent as entry (entry.code)}{@render option(entry)}{/each}
          </div>
        {/if}
        {#if !search && preferred.length}
          <div class="group" role="group" aria-label={$translate('currencies.suggested')}>
            <h3>{$translate('currencies.suggested')}</h3>
            {#each preferred as entry (entry.code)}{@render option(entry)}{/each}
          </div>
        {/if}
        {#if shown.length}
          <div class="group" role="group" aria-label={$translate('currencies.directory')}>
            {#if !search}<h3>{$translate('currencies.directory')}</h3>{/if}
            {#each shown as entry (entry.code)}{@render option(entry)}{/each}
          </div>
        {:else}<p role="status">{$translate('common.nothing_found')}</p>{/if}
      </div>
      <div class="actions">
        <Button appearance="link" text={$translate('common.cancel')} onClick={close} disabled={busy} />
        {#if clearable && currency}
          <Button appearance="link" text={$translate('common.clear')} onClick={() => select('')} disabled={busy} />
        {/if}
        <Button appearance="link" text={$translate('currencies.add')} onClick={startAdding} disabled={busy} />
      </div>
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
  h2 {
    margin: 0 0 0.75rem;
    font-size: 1rem;
    text-align: center;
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
    font-size: 0.85rem;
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
    flex: 0 0 1.8rem;
    height: 1.8rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--background-color);
    overflow: hidden;
  }
  .emblem > span {
    display: flex;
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
  .actions {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  @media (max-width: 767px) {
    dialog[open] {
      display: flex;
      flex-direction: column;
      width: 100vw;
      height: 100dvh;
      padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
        max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
      border: 0;
      border-radius: 0;
    }
    dialog::backdrop {
      background: var(--header-background-color, white);
    }
    .picker {
      flex: 1;
      min-height: 0;
    }
    .list {
      flex: 1;
      min-height: 0;
      max-height: none;
    }
    .actions {
      flex-shrink: 0;
    }
  }
</style>
