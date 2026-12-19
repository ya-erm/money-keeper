<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { groupingsStore } from '#lib/data/index.js';
  import type { Grouping } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import { automaticModes } from './model';
  import GroupingListItem from './GroupingListItem.svelte';

  export let selectedId: string | null = null;
  export let onSelect: ((id: string | null) => void) | undefined = undefined;
  export let onEdit: (grouping: Grouping) => void;

  $: options = [
    { id: null, name: $translate('analytics.accounts.grouping.not_selected'), icon: 'mdi:format-list-bulleted' },
    ...automaticModes.map((mode) => ({ ...mode, name: $translate(mode.label) })),
  ];
</script>

<div class="choices flex-col card-gap">
  {#if onSelect}
    <div class="options">
      {#each options as option (option.id)}
        <button
          type="button"
          class="option"
          aria-pressed={selectedId === option.id}
          on:click={() => onSelect?.(option.id)}
        >
          <span class="icon"><Icon name={option.icon} size={1.35} /></span>
          {option.name}
          {#if selectedId === option.id}<span class="check"><Icon name="mdi:check" size={1.35} /></span>{/if}
        </button>
      {/each}
    </div>
    <h2>{$translate('analytics.groupings.manual')}</h2>
  {/if}
  {#each $groupingsStore as grouping (grouping.id)}
    <GroupingListItem {grouping} selected={selectedId === grouping.id} {onEdit} {onSelect} />
  {:else}
    <p>{$translate('analytics.groupings.empty')}</p>
  {/each}
</div>

<style>
  .choices {
    padding: 1rem;
  }
  .options {
    background: var(--header-background-color);
    border-radius: 1rem;
    border: 1px solid var(--border-color);
    overflow: hidden;
  }
  .option {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.85rem 1rem;
    background: none;
    color: inherit;
    font: inherit;
    border: 0;
    text-align: left;
    cursor: pointer;
  }
  .option + .option {
    border-top: 1px solid var(--border-color);
  }
  .option:hover {
    background: var(--hover-background-color);
  }
  .option:focus-visible {
    outline-offset: -3px;
  }
  .icon,
  .check {
    display: flex;
    color: var(--secondary-text-color);
  }
  .check {
    margin-left: auto;
    color: var(--active-color);
  }
  h2,
  p {
    color: var(--secondary-text-color);
    font-size: 0.875rem;
    margin: 0 0.5rem;
    font-weight: 400;
  }
  h2 {
    margin-top: 0.75rem;
    text-transform: uppercase;
    font-size: 0.8rem;
  }
</style>
