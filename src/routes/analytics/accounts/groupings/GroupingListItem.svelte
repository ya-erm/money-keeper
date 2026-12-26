<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import type { Grouping } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import { uniqueGroups } from './model';

  export let grouping: Grouping;
  export let selected: boolean;
  export let onSelect: ((id: string | null) => void) | undefined;
  export let onEdit: (grouping: Grouping) => void;
  $: description = uniqueGroups(grouping.groups ?? [])
    .map((group) => `${group.name} (${group.accountIds.length})`)
    .join(', ');
</script>

<div class="item">
  <button
    type="button"
    aria-label={grouping.name}
    aria-pressed={onSelect ? selected : undefined}
    on:click={() => (onSelect ? onSelect(grouping.id) : onEdit(grouping))}
  >
    <span class="info">
      <span class="text-ellipsis">{grouping.name}</span>
      {#if description}<span class="description">{description}</span>{/if}
    </span>
    {#if selected}<Icon name="mdi:check" color="var(--active-color)" size={1.25} />{/if}
  </button>
  {#if onSelect}
    <button
      class="edit"
      type="button"
      aria-label={`${$translate('common.edit')} ${grouping.name}`}
      on:click={() => onEdit(grouping)}
    >
      <Icon name="mdi:pencil" size={1.25} />
    </button>
  {/if}
</div>

<style>
  .item {
    display: flex;
    background: var(--header-background-color);
    border: 1px solid var(--border-color);
    border-radius: 1rem;
    overflow: hidden;
  }
  button {
    color: inherit;
    background: none;
    border: 0;
    font: inherit;
    text-align: left;
    cursor: pointer;
    min-width: 0;
    padding: 0.75rem 1rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1;
  }
  button:focus-visible {
    outline-offset: -3px;
  }
  button:hover {
    background: var(--hover-background-color);
  }
  .info {
    min-width: 0;
    flex: 1;
  }
  .description {
    display: block;
    color: var(--secondary-text-color);
    font-size: 0.85rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 0.25rem;
  }
  .edit {
    color: var(--active-color);
    flex: none;
    padding: 0 0.875rem;
  }
</style>
