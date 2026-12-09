<script lang="ts">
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
  let color = account?.color;
  let currency = account?.currency ?? '';
  let selectedTags = account?.tagIds;
  let archived = account?.archived;
  let showReceiptScanButton = account?.showReceiptScanButton ?? false;

  const fallbackIcon = 'mdi:wallet-outline';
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
    const existingAccount = account;
    const id = existingAccount?.id ?? uuid();
    await accountsService.save({
      ...existingAccount,
      id,
      name,
      icon,
      color,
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

{#snippet iconButton()}
  <GridCircleItem
    icon={icon || fallbackIcon}
    backgroundColor={color}
    label={$translate('icons.select_icon')}
    onClick={openIconSelecting}
    testId="AccountIconButton"
  />
{/snippet}

<Modal width={20} bind:opened>
  <div slot="header" class="text-center mb-1">
    <div class="font-bold">{account?.name ?? $translate('accounts.new_account')}</div>
    <div class="subtitle" class:visibility-hidden={!archived}>{$translate('accounts.archived')}</div>
  </div>
  <form class="flex-col gap-1" data-testId="AccountForm" on:submit|preventDefault={handleSave}>
    <div class:account-name-row={!account}>
      {#if !account}
        {@render iconButton()}
      {/if}
      <Input label={$translate('accounts.name')} name="name" bind:value={name} required />
    </div>
    <Input label={$translate('accounts.currency')} name="currency" bind:value={currency} required />
    {#if account}
      <div class="icon-field">
        <span>{$translate('accounts.icon')}</span>
        <div>{@render iconButton()}</div>
      </div>
    {/if}
    <Input
      label={$translate('accounts.color')}
      type="color"
      name="color"
      bind:value={color}
      translate={$translate}
      optional
    />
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
        <Button bordered text={$translate('common.save')} type="submit" />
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
  .icon-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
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
