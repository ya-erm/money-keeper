<script lang="ts">
  import Modal from '@ya-erm/svelte-ui/Modal';
  import Button from '@ya-erm/svelte-ui/Button';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { automaticCategoryColor, categoryColor } from '#lib/categoryColor.js';
  import { categoriesStore, categoriesService } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import ConfirmationActions from '#lib/ui/ConfirmationActions.svelte';
  import { subScreenHistory } from '#lib/ui/layout/subScreenHistory.js';
  import { fitDialogToViewport } from '#lib/ui/fitDialogToViewport.js';
  import CategoryColorPalette from '../../categories/CategoryColorPalette.svelte';

  export let initialId: string;
  export let onClose: () => void;

  let currentId = initialId;
  let saving = false;
  let changes: Record<string, string | undefined> = {};
  $: current = $categoriesStore.find(({ id }) => id === currentId);
  $: if (!current) onClose();

  async function save() {
    if (saving) return;
    saving = true;
    try {
      for (const [id, color] of Object.entries(changes)) {
        const category = $categoriesStore.find((item) => item.id === id);
        if (category && color !== categoryColor(category.color)) {
          await categoriesService.save({ ...category, color });
        }
      }
      onClose();
    } catch {
      showErrorToast($translate('common.save_changes_failure'));
    } finally {
      saving = false;
    }
  }
</script>

{#if current}
  <Modal id="category-colors" opened={true} {onClose} width={21}>
    <!-- svelte-ignore a11y_autofocus (Keep initial focus off the category selector.) -->
    <h2 slot="header" id="category-colors.header" tabindex="-1" autofocus>{$translate('categories.colors')}</h2>
    <form class="flex-col gap-1" use:subScreenHistory={onClose} use:fitDialogToViewport on:submit|preventDefault={save}>
      <select aria-label={$translate('transactions.category')} bind:value={currentId} disabled={saving}>
        {#each ['OUT', 'IN'] as type (type)}
          {@const items = $categoriesStore.filter((item) => item.type === type)}
          {#if items.length}
            <optgroup label={$translate(type === 'OUT' ? 'categories.outgoings' : 'categories.incomings')}>
              {#each items as item (item.id)}
                <option value={item.id}>{item.name}</option>
              {/each}
            </optgroup>
          {/if}
        {/each}
      </select>
      <fieldset disabled={saving}>
        <CategoryColorPalette
          icon={current.icon || 'mdi:folder-outline'}
          color={Object.hasOwn(changes, currentId) ? changes[currentId] : categoryColor(current.color)}
          automatic={automaticCategoryColor($categoriesStore, currentId)}
          onChange={(value) => (changes = { ...changes, [currentId]: value })}
        />
      </fieldset>
      <ConfirmationActions onCancel={onClose} disabled={saving}>
        <Button type="submit" disabled={saving} text={$translate('common.save')} />
      </ConfirmationActions>
    </form>
  </Modal>
{/if}

<style>
  h2 {
    margin: 0 0 1rem;
    font-size: inherit;
    text-align: center;
    font-weight: 600;
    outline: none;
  }
  select {
    min-width: 0;
    width: 100%;
    font: inherit;
    color: inherit;
    background: var(--header-background-color);
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
    padding: 0.6rem;
  }
  fieldset {
    padding: 0;
    margin: 0;
    min-width: 0;
    border: none;
  }
</style>
