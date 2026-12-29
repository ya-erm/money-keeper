<script lang="ts">
  import ConfirmationActions from '#lib/ui/ConfirmationActions.svelte';
  import CurrencyIcon from '#lib/currencies/CurrencyIcon.svelte';
  import { goto } from '$app/navigation';
  import { v4 as uuid } from 'uuid';
  import Button from '@ya-erm/svelte-ui/Button';
  import Input from '@ya-erm/svelte-ui/Input';
  import InputLabel from '@ya-erm/svelte-ui/InputLabel';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';
  import { memberSettingsStore } from '#lib/data/members.js';
  import { accountsStore } from '#lib/data/accounts.js';
  import { currencyPrecision } from '#lib/debts/calculations.js';
  import { isValidSavingsGoal } from './savingsGoal.js';
  import CurrencyPicker from '#lib/currencies/CurrencyPicker.svelte';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { page } from '#lib/page.js';
  import { walletsService, walletsStore } from '#lib/data/wallets.js';
  import {
    activeParticipantsStore,
    participantHistoryStore,
    participantsService,
    selectedParticipantStore,
  } from '#lib/data/participants.js';
  import { translate } from '#lib/translate/index.js';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import GridCircleItem from '#lib/ui/GridCircleItem.svelte';
  import HeaderFormSubmitButton from '#lib/ui/layout/HeaderFormSubmitButton.svelte';
  import Modal from '#lib/ui/Modal.svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import CategoryIcons from '../../routes/categories/CategoryIcons.svelte';
  import { getWalletColor, getWalletIconForeground, walletColorPattern } from './color.js';
  import { walletIcons } from './icons.js';

  export let creating = false;
  export let id: string | null = null;
  let draftId = uuid();
  let initializedId: string | null = null;
  let initialColor = getWalletColor({ id: draftId });
  let color = initialColor;
  let name = '';
  let ownerId = '';
  let icon: string | null = null;
  let iconSelecting = false;
  let busy = false;
  let deleteOpened = false;
  let goalEnabled = false;
  let goalAmount = '';
  let goalCurrency = '';
  let goalDate = '';
  let selectingGoalCurrency = false;
  let initialGoal = '';
  $: iconBackground = getWalletColor({ id: draftId, color });
  function goalValue() {
    return goalEnabled
      ? { amount: Number(goalAmount), currency: goalCurrency, ...(goalDate && { targetDate: goalDate }) }
      : undefined;
  }
  function enableGoal() {
    if (!goalCurrency)
      goalCurrency =
        $selectedParticipantStore?.currency ?? $memberSettingsStore?.currency ?? $accountsStore[0]?.currency ?? 'EUR';
  }
  $: wallet = creating ? undefined : $walletsStore.find((item) => item.id === id);
  $: if (wallet && initializedId !== wallet.id) {
    // Keep the draft when the store updates the same wallet while the user is editing.
    // eslint-disable-next-line no-useless-assignment
    initializedId = wallet.id;
    name = wallet.name;
    icon = wallet.icon ?? null;
    initialColor = getWalletColor(wallet);
    color = initialColor;
    ownerId = wallet.participantId ?? '';
    draftId = wallet.id;
    goalEnabled = !!wallet.goal;
    goalAmount = wallet.goal ? String(wallet.goal.amount) : '';
    goalCurrency = wallet.goal?.currency ?? '';
    goalDate = wallet.goal?.targetDate ?? '';
    initialGoal = wallet.goal
      ? JSON.stringify({
          amount: wallet.goal.amount,
          currency: wallet.goal.currency,
          targetDate: wallet.goal.targetDate,
        })
      : '';
  }
  $: returnPath =
    $page.url.searchParams.get('from') === 'settings'
      ? '/settings/wallets'
      : $page.url.searchParams.get('from') === 'list'
        ? '/wallets/list'
        : '/wallets';

  async function save(archived = wallet?.archived ?? false) {
    if (busy || !name.trim() || (!creating && !wallet)) return;
    const draftGoal = goalValue();
    if (draftGoal && !isValidSavingsGoal(draftGoal)) {
      showErrorToast($translate('wallets.goal_invalid'));
      return;
    }
    busy = true;
    try {
      // Read the latest entity so an edit does not erase an update received from another device.
      const current = creating ? undefined : walletsService.getById(draftId);
      if (!creating && !current) throw new Error('Wallet is no longer available');
      const participantId = $activeParticipantsStore.length ? ownerId || undefined : current?.participantId;
      await walletsService.save({
        ...current,
        id: draftId,
        name: name.trim(),
        icon: icon?.trim() || undefined,
        color: creating || color !== initialColor ? getWalletColor({ id: draftId, color }) : current?.color,
        participantId,
        archived,
        // Editing another field must not overwrite a goal updated on another device.
        goal: creating || (JSON.stringify(draftGoal) ?? '') !== initialGoal ? draftGoal : current?.goal,
      });
      const owner = participantId ? participantsService.getById(participantId) : undefined;
      if (creating && owner && !owner.walletsOrder?.length) {
        await participantsService.save({
          ...owner,
          walletsOrder: [draftId, ...$walletsStore.filter((item) => item.id !== draftId).map((item) => item.id)],
        });
      }
      await finish(archived ? undefined : draftId);
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      busy = false;
    }
  }
  async function finish(selected?: string) {
    await goto(returnPath === '/wallets' && selected ? `/wallets?wallet=${encodeURIComponent(selected)}` : returnPath, {
      replace: true,
    });
  }
  async function remove() {
    const current = walletsService.getById(draftId);
    if (busy || !current?.archived) return;
    busy = true;
    try {
      await walletsService.save({ ...current, deleted: true });
      deleteOpened = false;
      await finish();
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      busy = false;
    }
  }
</script>

<Layout
  title={$translate(creating ? 'wallets.new' : 'wallets.edit_wallet')}
  onBack={() => goto(returnPath)}
  rightSlot={HeaderFormSubmitButton}
  hideMenu
>
  {#if creating || wallet}
    <form class="wallet-form flex-col gap-1" data-testId="WalletForm" on:submit|preventDefault={() => save()}>
      {#if wallet?.archived}<p class="hint">{$translate('accounts.archived')}</p>{/if}
      <div class="wallet-name-row">
        <GridCircleItem
          icon={icon || 'mdi:wallet-outline'}
          backgroundColor={iconBackground}
          iconColor={getWalletIconForeground(iconBackground)}
          label={$translate('icons.select_icon')}
          onClick={() => (iconSelecting = true)}
          testId="WalletIconButton"
        />
        <Input label={$translate('wallets.name')} name="wallet-name" bind:value={name} required maxlength={100} v2 />
      </div>
      <div class="wallet-color-field">
        <Input
          label={$translate('wallets.color')}
          name="wallet-color"
          type="color"
          bind:value={color}
          pattern={walletColorPattern}
          maxlength={7}
          title="#RRGGBB"
          required
        />
      </div>
      {#if $activeParticipantsStore.length}
        <label class="owner">
          {$translate('wallets.owner')}
          <select name="wallet-owner" bind:value={ownerId}>
            <option value="">{$translate('wallets.shared')}</option>
            {#each $activeParticipantsStore as person (person.id)}<option value={person.id}>{person.name}</option
              >{/each}
            {#if ownerId && !$activeParticipantsStore.some((person) => person.id === ownerId)}
              <option value={ownerId}
                >{$participantHistoryStore.find((person) => person.id === ownerId)?.name ?? '…'}</option
              >
            {/if}
          </select>
        </label>
      {/if}
      <div class="goal-settings">
        <Checkbox bind:checked={goalEnabled} onChange={enableGoal} label={$translate('wallets.goal_enabled')} />
        {#if goalEnabled}
          <div class="goal-fields" data-testId="WalletGoalFields">
            <div class="goal-amount-row">
              <Input
                name="wallet-goal-amount"
                label={$translate('wallets.goal_amount')}
                type="number"
                inputmode="decimal"
                bind:value={goalAmount}
                min={1 / 10 ** currencyPrecision(goalCurrency)}
                step="any"
                required
                clearable
                translate={$translate}
                testId="WalletGoalAmount"
              />
              <div class="goal-currency">
                <InputLabel text={$translate('accounts.currency')} />
                <button
                  class="currency-button"
                  type="button"
                  on:click={() => (selectingGoalCurrency = true)}
                  data-testId="WalletGoalCurrencyButton"
                  aria-label={`${$translate('accounts.currency')}: ${goalCurrency}`}
                >
                  <span class="flex items-center gap-0.25"><CurrencyIcon code={goalCurrency} />{goalCurrency}</span
                  ><Icon name="mdi:chevron-down" size={1.1} />
                </button>
              </div>
            </div>
            <Input
              name="wallet-goal-date"
              label={$translate('wallets.goal_date')}
              type="date"
              bind:value={goalDate}
              testId="WalletGoalDate"
            />
            <p class="hint goal-hint">{$translate('wallets.goal_help')}</p>
          </div>
        {/if}
      </div>
      <Button type="submit" disabled={busy} text={$translate('common.save')} />
      {#if wallet}
        {#if wallet.archived}
          <Button
            bordered
            appearance="transparent"
            disabled={busy}
            text={$translate('wallets.restore')}
            onClick={() => save(false)}
          />
          <Button
            bordered
            appearance="transparent"
            color="danger"
            disabled={busy}
            text={$translate('common.delete')}
            onClick={() => (deleteOpened = true)}
          />
        {:else}
          <Button
            bordered
            appearance="transparent"
            color="secondary"
            disabled={busy}
            text={$translate('wallets.archive')}
            onClick={() => save(true)}
          />
        {/if}
      {:else}<Button
          bordered
          appearance="transparent"
          color="secondary"
          disabled={busy}
          text={$translate('common.cancel')}
          onClick={() => goto(returnPath)}
        />{/if}
    </form>
  {:else}
    <div class="wallet-form">
      <p>{$translate('wallets.not_found')}</p>
      <a href={returnPath}>{$translate('common.back')}</a>
    </div>
  {/if}
</Layout>
{#if selectingGoalCurrency}<CurrencyPicker
    title={$translate('accounts.currency')}
    currency={goalCurrency}
    onSelect={(value) => {
      goalCurrency = value;
    }}
    onClose={() => (selectingGoalCurrency = false)}
  />{/if}
{#if iconSelecting}<SubScreen
    visible
    title={$translate('icons.select_icon')}
    onBack={() => (iconSelecting = false)}
    testId="WalletIconPicker"
  >
    <CategoryIcons
      icon={icon || 'mdi:wallet-outline'}
      icons={walletIcons}
      onSelect={(value) => {
        icon = value;
        iconSelecting = false;
      }}
    />
  </SubScreen>{/if}
<Modal bind:opened={deleteOpened} width={22} header={$translate('wallets.delete_confirm')}>
  <p>{$translate('wallets.delete_description')}</p>
  <div class="mt-1" data-testId="DeleteWalletConfirmation">
    <ConfirmationActions onCancel={() => (deleteOpened = false)} disabled={busy}>
      <Button color="danger" disabled={busy} text={$translate('common.delete')} onClick={remove} />
    </ConfirmationActions>
  </div>
</Modal>

<style>
  .wallet-form {
    padding: 1rem;
    max-width: 30rem;
    margin: auto;
  }
  .wallet-name-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.75rem;
  }
  .wallet-color-field :global(input[type='color']) {
    width: 2rem;
    height: 2rem;
    outline: 1px solid var(--secondary-text-color);
    outline-offset: -1px;
    border-radius: 0.375rem;
    cursor: pointer;
  }
  .owner {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  select {
    font: inherit;
    width: 100%;
    min-height: 2.75rem;
    padding: 0.6rem;
    border: 1px solid var(--border-color);
    border-radius: 0.65rem;
    color: var(--primary-text-color);
    background: var(--header-background-color);
  }
  .goal-settings,
  .goal-fields {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
  }
  .goal-amount-row {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: 0.5rem;
  }
  .goal-currency {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
  }
  .currency-button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    min-height: 2.5rem;
    width: 100%;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border-color);
    border-radius: 0.5rem;
    background: var(--header-background-color);
    color: var(--primary-text-color);
    font: inherit;
    cursor: pointer;
  }
  .goal-hint {
    font-size: 0.85rem;
  }
  .hint {
    color: var(--secondary-text-color);
    margin: 0;
  }
</style>
