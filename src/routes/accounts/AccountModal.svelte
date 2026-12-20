<script lang="ts">
  import ConfirmationActions from '#lib/ui/ConfirmationActions.svelte';
  import { DEFAULT_ACCOUNT_COLOR, getAccountIconForeground } from '#lib/accountIconColor.js';
  import { page } from '#lib/page.js';
  import { v4 as uuid } from 'uuid';

  import { accountTagsService, accountTagsStore, accountsService } from '#lib/data/index.js';
  import type { Account } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Button from '@ya-erm/svelte-ui/Button';
  import Checkbox from '@ya-erm/svelte-ui/Checkbox';
  import Input from '@ya-erm/svelte-ui/Input';
  import Modal from '@ya-erm/svelte-ui/Modal';
  import { subScreenHistory } from '#lib/ui/layout/subScreenHistory.js';
  import { fitDialogToViewport } from '#lib/ui/fitDialogToViewport.js';
  import InputLabel from '@ya-erm/svelte-ui/InputLabel';
  import GridCircleItem from '#lib/ui/GridCircleItem.svelte';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { deleteSearchParam, getSearchParam, setSearchParam } from '#lib/utils/index.js';
  import { showErrorToast, showSuccessToast } from '@ya-erm/svelte-ui/toasts';
  import TagsList from '#lib/widgets/TagsList.svelte';

  import CategoryIcons from '../categories/CategoryIcons.svelte';
  import AccountProductFields from './AccountProductFields.svelte';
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
  let product = account?.product;
  let form: HTMLFormElement;
  let saving = false;
  $: saveDisabled = saving || !currency || !name.trim();
  let archiveModalOpened = false;
  const cancelArchive = () => (archiveModalOpened = false);
  function close() {
    if (archiveModalOpened) cancelArchive();
    else if (deleteModalOpened) deleteModalOpened = false;
    else opened = false;
  }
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

  const handleSave = async (archived = account?.archived) => {
    if (saveDisabled || !form.reportValidity()) return;
    saving = true;
    try {
      const existingAccount = account;
      const id = existingAccount?.id ?? uuid();
      await accountsService.save({
        ...(existingAccount && accountsService.getById(id)),
        product,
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
    } finally {
      saving = false;
    }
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
</script>

<SubScreen
  visible={opened}
  title={$translate(account ? 'accounts.edit_account' : 'accounts.new_account')}
  onBack={close}
  rightSlot={Button}
  rightSlotProps={{
    text: $translate('common.done'),
    appearance: 'transparent',
    disabled: saveDisabled,
    onClick: () => form.requestSubmit(),
  }}
  testId="AccountEditorPortal"
  width="30rem"
  manageHistory={!!account}
  focusOnOpen
>
  <form
    class="account-form flex-col gap-1"
    bind:this={form}
    data-testId="AccountForm"
    on:submit|self|preventDefault={() => handleSave()}
  >
    <div class="account-name-row">
      <GridCircleItem
        icon={icon || fallbackIcon}
        backgroundColor={iconBackground}
        iconColor={getAccountIconForeground(iconBackground)}
        label={$translate('icons.select_icon')}
        onClick={openIconSelecting}
        testId="AccountIconButton"
      />
      <Input label={$translate('accounts.name')} name="name" bind:value={name} required />
    </div>
    <AccountProductFields bind:product bind:currency />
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
    <div class="actions">
      {#if account?.archived}
        <div class="subtitle">{$translate('accounts.archived')}</div>
        <div class="archive-actions">
          <Button
            bordered
            color="danger"
            appearance="transparent"
            text={$translate('common.delete')}
            disabled={saving}
            onClick={() => (deleteModalOpened = true)}
          />
          <Button
            appearance="transparent"
            bordered
            text={$translate('accounts.restore')}
            disabled={saveDisabled}
            onClick={() => handleSave(false)}
          />
        </div>
      {:else if account}
        <Button
          color="danger"
          appearance="transparent"
          text={$translate('accounts.archive')}
          disabled={saveDisabled}
          onClick={() => (archiveModalOpened = form.reportValidity())}
        />
      {/if}
      <Button bordered text={$translate('common.save')} type="submit" disabled={saveDisabled} />
    </div>
  </form>
  {#if archiveModalOpened}
    <Modal
      id="archive-account"
      width={22}
      header={$translate('accounts.archive_confirm', { values: { name } })}
      bind:opened={archiveModalOpened}
    >
      <div class="flex-col gap-1" use:subScreenHistory={cancelArchive} use:fitDialogToViewport>
        <span>{$translate('accounts.archive_description')}</span>
        <ConfirmationActions onCancel={cancelArchive} disabled={saving}>
          <Button
            text={$translate('accounts.archive')}
            color="danger"
            appearance="transparent"
            bordered
            disabled={saving}
            onClick={() => handleSave(true)}
          />
        </ConfirmationActions>
      </div>
    </Modal>
  {/if}
  <DeleteAccountModal bind:opened={deleteModalOpened} onDelete={handleDelete} />
</SubScreen>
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

<style>
  :global(.sub-screen:focus):has(.account-form) {
    outline: none;
  }
  .account-form {
    min-height: 100%;
    padding: 1rem;
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
  }
  .actions {
    margin-top: auto;
    display: grid;
    gap: 0.5rem;
    padding-top: 0.5rem;
  }
  .actions :global(button:disabled),
  :global(.sub-screen):has(.account-form) :global(.navigation-right-button button:disabled) {
    opacity: 0.5;
    cursor: default;
  }
  .archive-actions {
    display: grid;
    gap: 0.75rem;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  :global([id='archive-account.header']) {
    overflow-wrap: anywhere;
  }
  @media (max-width: 374px) {
    .archive-actions :global(button) {
      padding-inline: 0.25rem;
    }
    :global(.sub-screen):has(.account-form) :global(.navigation-title) {
      font-size: 1.05rem;
    }
  }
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
    text-align: center;
    color: var(--secondary-text-color);
  }
</style>
