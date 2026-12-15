<script lang="ts">
  import CurrencyIcon from '#lib/currencies/CurrencyIcon.svelte';
  import { goto } from '$app/navigation';
  import { v4 as uuid } from 'uuid';
  import dayjs from 'dayjs';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import InputLabel from '@ya-erm/svelte-ui/InputLabel';
  import Input from '@ya-erm/svelte-ui/Input';
  import MultiSwitch from '@ya-erm/svelte-ui/MultiSwitch';
  import { currencyRatesStore, settingsStore } from '#lib/data/index.js';
  import { walletOverviewStore } from './overview.js';
  import { suggestConversion, type ConversionDraft } from './conversion.js';
  import WalletConversionFields from './WalletConversionFields.svelte';
  import SwapTransferButton from '#lib/ui/SwapTransferButton.svelte';
  import WalletSelector from './WalletSelector.svelte';
  import CurrencyPicker from '#lib/currencies/CurrencyPicker.svelte';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { page } from '#lib/page.js';
  import { $initialized as dataInitialized } from '#lib/data/initialized.js';
  import { accountsService } from '#lib/data/accounts.js';
  import AccountSelector from '../../routes/transactions/form/AccountSelector.svelte';
  import Button from '@ya-erm/svelte-ui/Button';
  import { accountsStore } from '#lib/data/accounts.js';
  import { selectedParticipantStore } from '#lib/data/participants.js';
  import { walletsStore, walletTransfersService, walletTransfersStore } from '#lib/data/wallets.js';
  import type { Account, Participant, WalletTransfer } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import HeaderFormSubmitButton from '#lib/ui/layout/HeaderFormSubmitButton.svelte';
  import { walletCurrencies, orderedItems, validateWalletTransfer } from './calculations.js';

  let busy = false;
  let ready = false;
  let initializedKey: string | null = null;
  let editedTransfer: WalletTransfer | null = null;
  let draftId = uuid();
  let fromId: string | null = '';
  let toId: string | null = null;
  let transferCurrency = 'RSD';
  let amount = '';
  let date = dayjs().format('YYYY-MM-DD');
  let time = dayjs().format('HH:mm');
  let selectingCurrency = false;
  let comment = '';
  let unallocatedAccountId: string | null | undefined; // undefined suggests the only account, null clears it.
  let converting = false;
  let conversion: ConversionDraft | null = null;
  $: modes = [
    { id: 'transfer', title: $translate('wallets.redistribution') },
    { id: 'conversion', title: $translate('wallets.conversion') },
  ];
  let selectingAccount = false;
  $: currencyFromUrl = $page.url.searchParams.get('currency') ?? '';
  $: allAccounts = [...$accountsStore, ...accountsService.deletedItems];
  $: transferId = $page.url.searchParams.get('transfer');
  $: sourceId = $page.url.searchParams.get('wallet');
  $: targetId = $page.url.searchParams.get('to') ?? '';
  $: contextId = $page.url.searchParams.get('wallet') ?? targetId;
  $: currencies = walletCurrencies($accountsStore, $walletTransfersStore).sort();
  $: formKey = initialize(
    $dataInitialized,
    transferId,
    targetId,
    sourceId,
    $walletTransfersStore,
    currencies,
    $selectedParticipantStore,
    currencyFromUrl,
    $page.url.searchParams.get('type') === 'conversion',
  );
  $: matchingAccounts = formKey
    ? $accountsStore.filter((account) => !account.archived && account.currency === transferCurrency)
    : [];
  $: unallocatedEndpoint = !!formKey && (fromId === '' || toId === '');
  $: effectiveAccountId = allAccounts.some(
    (account) => account.id === unallocatedAccountId && account.currency === transferCurrency,
  )
    ? (unallocatedAccountId ?? null)
    : unallocatedAccountId === undefined && matchingAccounts.length === 1
      ? matchingAccounts[0].id
      : null;
  $: bankFilter = accountFilterFor(transferCurrency, effectiveAccountId);
  function accountFilterFor(currency: string, selected: string | null) {
    return (account: Account) => account.currency === currency && (!account.archived || account.id === selected);
  }
  function initialize(
    loaded: boolean,
    id: string | null,
    target: string,
    source: string | null,
    transfers: WalletTransfer[],
    currencies: string[],
    participant: Participant | null,
    requestedCurrency: string,
    requestConversion: boolean,
  ) {
    if (!loaded) return null;
    const key = JSON.stringify([id, target, source, requestedCurrency, requestConversion]);
    if (initializedKey === key) return key;
    initializedKey = key;
    const transfer = id ? transfers.find((item) => item.id === id) : undefined;
    ready = !id || !!transfer;
    editedTransfer = transfer ?? null;
    draftId = transfer?.id ?? uuid();
    fromId =
      transfer?.conversion?.walletId ??
      (transfer
        ? (transfer.fromWalletId ?? '')
        : (source ??
          orderedItems(
            $walletsStore.filter((wallet) => !wallet.archived),
            participant?.walletsOrder,
          )[0]?.id ??
          ''));
    toId = transfer && !transfer.conversion ? (transfer.toWalletId ?? '') : target || null;
    unallocatedAccountId = transfer ? (transfer.unallocatedAccountId ?? null) : undefined;
    transferCurrency =
      transfer?.currency ??
      (currencies.includes(requestedCurrency)
        ? requestedCurrency
        : currencies.includes(participant?.currency ?? '')
          ? participant!.currency!
          : (currencies[0] ?? 'RSD'));
    amount = transfer?.amount.toString() ?? '';
    date = transfer ? dayjs(transfer.date).format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
    time = transfer ? dayjs(transfer.date).format('HH:mm') : dayjs().format('HH:mm');
    comment = transfer?.comment ?? '';
    conversion = transfer?.conversion
      ? {
          walletId: transfer.conversion.walletId,
          currency: transfer.currency,
          amount: transfer.amount,
          targetCurrency: transfer.conversion.currency,
          targetAmount: transfer.conversion.amount,
          useRate: false,
        }
      : null;
    setMode(transfer ? !!transfer.conversion : requestConversion);
    return key;
  }
  function setMode(convert: boolean) {
    converting = convert;
    if (!converting || conversion) return;
    const walletId =
      fromId ||
      toId ||
      orderedItems(
        $walletsStore.filter((wallet) => !wallet.archived),
        $selectedParticipantStore?.walletsOrder,
      )[0]?.id ||
      '';
    conversion = suggestConversion(
      walletId,
      $walletOverviewStore.get(walletId) ?? [],
      transferCurrency,
      $currencyRatesStore,
      !!$settingsStore.hideBalances,
    );
  }
  async function finish(selected?: string) {
    const walletId =
      contextId ||
      selected ||
      editedTransfer?.conversion?.walletId ||
      editedTransfer?.toWalletId ||
      editedTransfer?.fromWalletId;
    await goto(
      $page.url.searchParams.get('from') === 'settings'
        ? '/settings/wallets'
        : $page.url.searchParams.has('wallet') && contextId === ''
          ? '/wallets?unallocated=1'
          : walletId
            ? `/wallets?wallet=${encodeURIComponent(walletId)}`
            : '/wallets',
      { replace: true },
    );
  }
  function swapWallets() {
    [fromId, toId] = [toId, fromId];
  }
  async function saveTransfer() {
    if (busy || !ready) return;
    if (!converting && (fromId === null || toId === null)) {
      showErrorToast($translate(fromId === null ? 'wallets.choose_source' : 'wallets.choose_destination'));
      return;
    }
    const current = transferId ? walletTransfersService.getById(draftId) : undefined;
    if (transferId && !current) {
      showErrorToast($translate('wallets.save_failed'));
      return;
    }
    const fromWallet = $walletsStore.find((wallet) => wallet.id === fromId);
    const toWallet = $walletsStore.find((wallet) => wallet.id === toId);
    const sameEndpoints =
      current?.fromWalletId === (fromId || undefined) && current?.toWalletId === (toId || undefined);
    const transfer: WalletTransfer = {
      id: draftId,
      ...(converting && conversion
        ? {
            currency: conversion.currency,
            amount: Number(conversion.amount),
            conversion: {
              walletId: conversion.walletId,
              currency: conversion.targetCurrency,
              amount: Number(conversion.targetAmount),
            },
          }
        : {
            ...(unallocatedEndpoint && effectiveAccountId ? { unallocatedAccountId: effectiveAccountId } : {}),
            fromWalletId: fromId || undefined,
            toWalletId: toId || undefined,
            currency: transferCurrency,
            amount: Number(amount),
            contributorParticipantId: sameEndpoints
              ? current?.contributorParticipantId
              : (fromWallet?.participantId ?? toWallet?.participantId),
          }),
      date:
        current && dayjs(current.date).format('YYYY-MM-DD') === date && dayjs(current.date).format('HH:mm') === time
          ? current.date
          : dayjs(`${date}T${time}`).toISOString(),
      comment: comment.trim() || undefined,
    };
    if (!validateWalletTransfer(transfer, $walletsStore, allAccounts)) {
      showErrorToast($translate(converting ? 'wallets.invalid_conversion' : 'wallets.invalid_transfer'));
      return;
    }
    busy = true;
    try {
      await walletTransfersService.save(transfer);
      await finish(transfer.conversion?.walletId ?? transfer.toWalletId ?? transfer.fromWalletId);
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      busy = false;
    }
  }
  async function remove() {
    const current = walletTransfersService.getById(draftId);
    if (busy || !current) return;
    busy = true;
    try {
      await walletTransfersService.save({ ...current, deleted: true });
      await finish();
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      busy = false;
    }
  }
</script>

<Layout
  title={$translate(converting ? 'wallets.conversion' : 'wallets.transfer')}
  onBack={() => finish()}
  rightSlot={HeaderFormSubmitButton}
  hideMenu
>
  {#if ready}
    <form class="editor" on:submit|preventDefault={saveTransfer} data-testId="WalletTransferForm">
      <MultiSwitch
        options={modes}
        selected={modes[converting ? 1 : 0]}
        onChange={(option) => setMode(option.id === 'conversion')}
        disabled={busy}
        testId="WalletTransferType"
      />
      {#if converting && conversion}
        <WalletConversionFields bind:draft={conversion} disabled={busy} />
      {:else}
        <div class="wallet-endpoints">
          <WalletSelector
            name="from-wallet"
            label={$translate('wallets.from')}
            bind:walletId={fromId}
            testId="SourceWalletSelect"
            disabled={busy}
          />
          <SwapTransferButton onSwap={swapWallets} disabled={busy || fromId === toId}>
            <WalletSelector
              name="to-wallet"
              label={$translate('wallets.to')}
              bind:walletId={toId}
              testId="DestinationWalletSelect"
              disabled={busy}
            />
          </SwapTransferButton>
        </div>
        <div class="two-fields">
          <label
            >{$translate('transactions.amount')}<input
              name="wallet-amount"
              type="number"
              min="0"
              step="any"
              bind:value={amount}
              required
            /></label
          >
          <div class="field">
            <InputLabel text={$translate('accounts.currency')} />
            <button
              class="currency-button"
              type="button"
              data-testId="WalletCurrencyButton"
              disabled={busy}
              aria-label={`${$translate('accounts.currency')}: ${transferCurrency}`}
              on:click={() => (selectingCurrency = true)}
            >
              <span class="flex items-center gap-0.25"><CurrencyIcon code={transferCurrency} />{transferCurrency}</span
              ><Icon name="mdi:chevron-down" size={1.1} />
            </button>
          </div>
        </div>
        {#if unallocatedEndpoint}
          <div class="flex-col gap-0.5" data-testId="UnallocatedAccountField">
            {#if matchingAccounts.length || effectiveAccountId}
              <AccountSelector
                name="unallocated-account"
                optional
                testId="UnallocatedAccountSelect"
                label={$translate('wallets.distribution_account')}
                bind:accountId={() => effectiveAccountId, (value) => (unallocatedAccountId = value ?? null)}
                bind:selecting={selectingAccount}
                historicalAccount={allAccounts.find((account) => account.id === effectiveAccountId) ?? null}
                accountFilter={bankFilter}
              />
              {#if effectiveAccountId}<Button
                  appearance="link"
                  text={$translate('wallets.without_account')}
                  onClick={() => (unallocatedAccountId = null)}
                />{/if}
              <small class="account-hint">{$translate('wallets.distribution_account_hint')}</small>
            {:else}<small class="account-hint">{$translate('wallets.no_distribution_account')}</small>{/if}
          </div>
        {/if}
      {/if}
      <div class="flex-col gap-0.5">
        <InputLabel text={$translate('transactions.dateTime')} />
        <div class="date-time">
          <Input
            name="wallet-date"
            type="date"
            aria-label={$translate('transactions.date')}
            bind:value={date}
            required
          />
          <Input
            name="wallet-time"
            type="time"
            aria-label={$translate('transactions.time')}
            bind:value={time}
            required
          />
        </div>
      </div>
      <label>{$translate('transactions.comment')}<input name="wallet-comment" bind:value={comment} /></label>
      <div class="toolbar">
        {#if editedTransfer}<button type="button" class="danger" disabled={busy} on:click={remove}
            >{$translate('common.delete')}</button
          >{/if}
        <button type="submit" class="primary" disabled={busy || !ready}>{$translate('common.save')}</button>
      </div>
    </form>
  {:else if $dataInitialized}<p>{$translate('wallets.transfer_not_found')}</p>{/if}
</Layout>

{#if selectingCurrency}<CurrencyPicker
    title={$translate('accounts.currency')}
    currency={transferCurrency}
    suggestions={currencies}
    onSelect={(value) => {
      if (value !== transferCurrency) unallocatedAccountId = editedTransfer ? null : undefined;
      transferCurrency = value;
    }}
    onClose={() => (selectingCurrency = false)}
  />{/if}

<style>
  .account-hint {
    color: var(--secondary-text-color);
    font-size: 0.85rem;
  }
  .editor {
    padding: 1rem;
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
    box-sizing: border-box;
    min-height: 100%;
    max-width: 36rem;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 0;
  }
  button,
  input {
    font: inherit;
  }
  input {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: 2.75rem;
    padding: 0.6rem;
    border: 1px solid var(--border-color);
    border-radius: 0.65rem;
    background: var(--header-background-color);
    color: var(--primary-text-color);
    font-size: 1rem;
  }
  button {
    min-height: 2.75rem;
    padding: 0.6rem 0.8rem;
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
    background: var(--header-background-color);
    color: var(--primary-text-color);
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .primary {
    background: var(--active-color);
    color: var(--background-color);
  }
  .danger {
    color: var(--red-color);
  }
  .toolbar {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .wallet-endpoints {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: repeat(2, 1fr);
    gap: 1rem;
  }
  .two-fields {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 0.5rem;
  }
  .date-time {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 1rem;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 0;
  }
  .currency-button {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--active-color);
    gap: 0.5rem;
  }
  p {
    padding: 1rem;
  }
</style>
