<script lang="ts">
  import { v4 as uuid } from 'uuid';
  import { accountsStore, groupingsService } from '#lib/data/index.js';
  import type { Group, Grouping } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Button from '@ya-erm/svelte-ui/Button';
  import Input from '@ya-erm/svelte-ui/Input';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { accountGroups, assignAccount, groupColor, uniqueGroups } from '../model';
  import GroupList from './GroupList.svelte';
  import GroupAccountList from './GroupAccountList.svelte';

  export let grouping: Grouping;
  export let canSave = false;
  export let onSave: (value: Grouping) => Promise<void>;
  let name = grouping.name;
  let groups: Group[] = uniqueGroups(grouping.groups ?? []).map((group, i) => ({
    ...group,
    color: group.color || groupColor(i),
  }));
  const hadDuplicates = groups.some(
    (group, i) => group.accountIds?.length !== (grouping.groups?.[i].accountIds?.length ?? 0),
  );
  let saving = false;

  function addGroup() {
    groups = [...groups, { id: uuid(), name: '', color: groupColor(groups.length), accountIds: [] }];
  }

  $: assigned = accountGroups(groups);
  $: names = groups.map((group) => group.name.trim().toLocaleLowerCase());
  $: duplicateName = new Set(names.filter(Boolean)).size < names.filter(Boolean).length;
  $: invalid = !name.trim() || !groups.length || names.includes('') || duplicateName;

  $: canSave = !invalid && !saving;

  async function handleSave() {
    if (!canSave) return;
    saving = true;
    try {
      const value = {
        ...grouping,
        name: name.trim(),
        groups: groups.map((group) => ({ ...group, name: group.name.trim() })),
      };
      await groupingsService.save(value);
      await onSave(value);
    } catch {
      showErrorToast($translate('common.save_changes_failure'));
    } finally {
      saving = false;
    }
  }
</script>

<div class="editor flex-col gap-1" data-testId="GroupingForm">
  <form id="grouping-editor" class="flex-col gap-1" on:submit|preventDefault={handleSave}>
    <Input label={$translate('analytics.groupings.name')} name="name" bind:value={name} required v2 />
    <GroupList bind:groups {addGroup} {assigned} accounts={$accountsStore} />
    {#if duplicateName}<p class="error" role="alert">{$translate('analytics.groupings.duplicate_name')}</p>{/if}
    {#if hadDuplicates}<p class="notice">{$translate('analytics.groupings.duplicate_accounts')}</p>{/if}
  </form>
  {#if groups.length}
    <GroupAccountList
      accounts={$accountsStore}
      {groups}
      {assigned}
      onAssign={(id, groupId) => (groups = assignAccount(groups, id, groupId))}
    />
  {/if}
  <Button text={$translate('common.save')} type="submit" form="grouping-editor" bordered disabled={!canSave} />
</div>

<style>
  .editor {
    padding: 1rem;
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
  }
  p {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.35;
  }
  .notice {
    color: var(--secondary-text-color);
  }
  .error {
    color: var(--red-color);
  }
  .editor :global(button[type='submit']:disabled) {
    opacity: 0.5;
  }
</style>
