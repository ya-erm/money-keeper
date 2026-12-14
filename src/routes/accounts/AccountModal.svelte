<script lang="ts">
  import { DEFAULT_ACCOUNT_COLOR, getAccountIconForeground } from '#lib/accountIconColor.js';
  import { page } from '#lib/page.js';
  import { v4 as uuid } from 'uuid';

  import { accountTagsService, accountTagsStore, accountsService } from '#lib/data/index.js';
  import type { Account } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Button from '@ya-erm/svelte-ui/Button';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';
  import Input from '@ya-erm/svelte-ui/Input';
  import InputLabel from '@ya-erm/svelte-ui/InputLabel';
  import GridCircleItem from '#lib/ui/GridCircleItem.svelte';
  import CurrencyField from '#lib/currencies/CurrencyField.svelte';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import Modal from '#lib/ui/Modal.svelte';
  import { deleteSearchParam, getSearchParam, setSearchParam } from '#lib/utils/index.js';
  import { showErrorToast, showSuccessToast } from '@ya-erm/svelte-ui/toasts';
  import TagsList from '#lib/widgets/TagsList.svelte';

  import CategoryIcons from '../categories/CategoryIcons.svelte';
  import DeleteAccountModal from './DeleteAccountModal.svelte';
  import accountIcons from './icons.json';

  $: accountTags = $accountTagsStore;

  export let opened: boolean;
  export let account: Account | null = null;
  export let onCreate: ((id: string) => Promise<void>) | undefined = undefined;

  let name = account?.name ?? '';
  let icon = account?.icon;
  let color = account?.color || DEFAULT_ACCOUNT_COLOR;
  let currency = account?.currency ?? '';
  let selectedTags = account?.tagIds;
  let archived = account?.archived;
  let showReceiptScanButton = account?.showReceiptScanButton ?? false;

  const fallbackIcon = 'mdi:wallet-outline';
  $: iconBackground = color || DEFAULT_ACCOUNT_COLOR;
  $: iconSelecting = getSearchParam($page, 'account-icon') === '1';

  const openIconSelecting = () =>
    void setSearchParam($page, 'account-icon', '1', {
      replace: false,
      state: { ...$page.state, accountIconPicker: true },
    });

  const closeIconSelecting = () => {
    if ($page.state.accountIconPicker) history.back();
    else void deleteSearchParam($page, 'account-icon');
  };

  const handleSave = async () => {
    if (!currency) return;
    const existingAccount = account;
    const id = existingAccount?.id ?? uuid();
    await accountsService.save({
      ...existingAccount,
      id,
      name,
      icon,
      color: iconBackground,
      currency,
      tagIds: selectedTags,
      archived,
      showReceiptScanButton,
    });
    if (!existingAccount) await onCreate?.(id);
    opened = false;
  };

  let deleteModalOpened = false;

  const handleDelete = async () => {
    if (!account) return;
    try {
      accountsService.delete(account);
      showSuccessToast($translate('accounts.delete_account_success'));
      opened = false;
    } catch {
      showErrorToast($translate('accounts.delete_account_failure'));
    }
  };

  const handleArchive = async () => {
    archived = true;
    await handleSave();
  };

  const handleRestore = async () => {
    archived = false;
    await handleSave();
  };
</script>

<Modal width={20} bind:opened>
  <div slot="header" class="text-center mb-1">
    <div class="font-bold">{account?.name ?? $translate('accounts.new_account')}</div>
    <div class="subtitle" class:visibility-hidden={!archived}>{$translate('accounts.archived')}</div>
  </div>
  <form class="flex-col gap-1" data-testId="AccountForm" on:submit|preventDefault={handleSave}>
    <div class="account-name-row">
      <GridCircleItem
        icon={icon || fallbackIcon}
        backgroundColor={iconBackground}
        iconColor={getAccountIconForeground(iconBackground)}
        label={$translate('icons.select_icon')}
        onClick={openIconSelecting}
        testId="AccountIconButton"
      />
      <Input label={$translate('accounts.name')} name="name" bind:value={name} required v2 />
    </div>
    <CurrencyField label={$translate('accounts.currency')} name="currency" bind:value={currency} />
    <div class="account-color-field">
      <Input
        label={$translate('accounts.color')}
        type="color"
        name="color"
        bind:value={color}
        translate={$translate}
        optional
      />
    </div>
    <div class="flex-col gap-0.5">
      <InputLabel text={$translate('accounts.tags')} optional translate={$translate} />
      <TagsList
        bind:selectedTags
        tags={accountTags}
        onAdd={(t) => accountTagsService.save(t)}
        onEdit={(t) => accountTagsService.save(t)}
        onDelete={(t) => accountTagsService.delete(t)}
      />
    </div>
    <Checkbox bind:checked={showReceiptScanButton} label={$translate('accounts.show_receipt_scan_button')} />
    <div class="grid-col-2 gap-1">
      {#if !!account}
        {#if archived}
          <Button
            bordered
            color="danger"
            appearance="transparent"
            text={$translate('common.delete')}
            onClick={() => (deleteModalOpened = true)}
          />
        {:else}
          <Button
            bordered
            color="secondary"
            appearance="transparent"
            text={$translate('accounts.archive')}
            onClick={handleArchive}
          />
        {/if}
      {:else}
        <Button
          bordered
          color="secondary"
          appearance="transparent"
          text={$translate('common.cancel')}
          onClick={() => (opened = false)}
        />
      {/if}
      {#if archived}
        <Button bordered text={$translate('accounts.restore')} onClick={handleRestore} />
      {:else}
        <Button bordered text={$translate('common.save')} type="submit" disabled={!currency} />
      {/if}
    </div>
  </form>
  {#if iconSelecting}
    <SubScreen
      visible
      manageHistory={false}
      focusOnOpen
      title={$translate('icons.select_icon')}
      onBack={closeIconSelecting}
      testId="AccountIconPicker"
    >
      <CategoryIcons
        icon={icon ?? null}
        icons={accountIcons}
        {fallbackIcon}
        manualLabel={$translate('icons.name')}
        onSelect={(value) => {
          icon = value?.trim() || undefined;
          closeIconSelecting();
        }}
      >
        <p slot="custom-help" class="icon-help">
          {$translate('icons.custom_format', { values: { example: fallbackIcon } })}
          <a href="https://icon-sets.iconify.design/" target="_blank" rel="noopener noreferrer">
            {$translate('icons.browse_iconify')}
          </a>
        </p>
      </CategoryIcons>
    </SubScreen>
  {/if}
</Modal>

<DeleteAccountModal bind:opened={deleteModalOpened} onDelete={handleDelete} />

<style>
  .account-name-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.75rem;
  }
  .account-color-field :global(input[type='color']) {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    outline: 1px solid var(--secondary-text-color);
    outline-offset: -1px;
    cursor: pointer;
  }
  .account-color-field :global(input[type='color']::-webkit-color-swatch-wrapper) {
    padding: 2px;
  }
  .account-color-field :global(input[type='color']::-webkit-color-swatch) {
    border: 0;
    border-radius: 50%;
  }
  .account-color-field :global(input[type='color']::-moz-color-swatch) {
    border: 0;
    border-radius: 50%;
  }
  .account-color-field :global(input[type='color']:focus-visible) {
    outline: 2px solid var(--active-color);
    outline-offset: 1px;
  }
  .icon-help {
    margin: 0;
    color: var(--secondary-text-color);
  }
  .icon-help a {
    display: block;
    margin-top: 0.25rem;
  }
  .subtitle {
    font-size: 0.9rem;
    opacity: 0.5;
    height: 1rem;
    transition: height 0.5s;
    overflow: hidden;
  }
  .visibility-hidden {
    height: 0;
  }
</style>
