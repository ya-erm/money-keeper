<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { accountsStore, groupingsStore, memberSettingsStore, selectedParticipantStore } from '#lib/data/index.js';
  import type { Grouping } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import { automaticModes, type AutomaticModeId } from './model';
  import ColorEditor from './ColorEditor.svelte';
  import GroupingListItem from './GroupingListItem.svelte';

  export let selectedId: string | null = null;
  export let onSelect: ((id: string | null) => Promise<void>) | undefined = undefined;
  export let onEdit: (grouping: Grouping) => void;

  let colorMode: AutomaticModeId | null = null;
  $: options = [
    { id: null, name: $translate('analytics.accounts.grouping.not_selected'), icon: 'mdi:format-list-bulleted' },
    ...automaticModes.map((mode) => ({ ...mode, name: $translate(mode.label) })),
  ];
</script>

<div class="choices flex-col card-gap">
  {#if onSelect}
    <div class="options">
      {#each options as option (option.id)}
        <div class="row">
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
          {#if option.id && $accountsStore.length}
            <button
              type="button"
              class="palette"
              aria-label={`${$translate('analytics.groupings.colors')} · ${option.name}`}
              on:click={() => (colorMode = option.id)}
            >
              <Icon name="mdi:palette-outline" size={1.35} />
            </button>
          {/if}
        </div>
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

{#if onSelect}
  {#key $selectedParticipantStore?.id}
    <ColorEditor
      mode={colorMode}
      colors={$memberSettingsStore?.automaticGroupColors ?? {}}
      onBack={() => (colorMode = null)}
      {onSelect}
    />
  {/key}
{/if}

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
  .row {
    display: flex;
  }
  .option,
  .palette {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex: 1;
    padding: 0.85rem 1rem;
    background: none;
    color: inherit;
    font: inherit;
    border: 0;
    text-align: left;
    cursor: pointer;
  }
  .palette {
    flex: none;
    padding: 0 0.875rem;
    color: var(--active-color);
  }
  .row + .row {
    border-top: 1px solid var(--border-color);
  }
  button:hover {
    background: var(--hover-background-color);
  }
  button:focus-visible {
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
