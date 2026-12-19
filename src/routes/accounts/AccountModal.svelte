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
  const close = () => (opened = false);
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
    if (!currency || !name.trim() || !form.reportValidity()) return;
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
    {#if account?.archived}<div class="subtitle">{$translate('accounts.archived')}</div>{/if}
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
    <AccountProductFields bind:product />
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
    <div class="actions" class:editing={!!account}>
      {#if !!account}
        {#if account?.archived}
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
            onClick={() => handleSave(true)}
          />
        {/if}
      {/if}
      {#if account?.archived}
        <Button bordered text={$translate('accounts.restore')} onClick={() => handleSave(false)} />
      {:else}
        <Button bordered text={$translate('common.save')} type="submit" disabled={!currency || !name.trim()} />
      {/if}
    </div>
  </form>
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
  .account-form {
    min-height: 100%;
    padding: 1rem;
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
  }
  .actions {
    margin-top: auto;
    display: grid;
    gap: 1rem;
    padding-top: 0.5rem;
  }
  .editing {
    grid-template-columns: repeat(2, minmax(0, 1fr));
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
