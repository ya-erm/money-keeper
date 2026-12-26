<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import type { Account, Group } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  export let groups: Group[];
  export let accounts: Account[];
  export let assigned: Map<string, Group>;
  export let addGroup: () => void;
  let list: HTMLDivElement;
  async function add() {
    addGroup();
    await tick();
    list.querySelector<HTMLInputElement>('.group:last-child input[type=text]')?.focus();
  }
</script>

<section>
  <div class="heading">
    <h2>{$translate('analytics.groupings.groups')}</h2>
    <button type="button" class="add" on:click={add}
      ><Icon name="mdi:plus" size={1.2} />{$translate('analytics.groupings.groups.add')}</button
    >
  </div>
  <div bind:this={list} class="list">
    {#each groups as group, i (group.id)}
      {@const label =
        group.name.trim() || $translate('analytics.groupings.group_number', { values: { number: i + 1 } })}
      <div class="group" data-testId="GroupingGroup">
        <input
          type="color"
          aria-label={`${$translate('analytics.groupings.groups.color')} ${label}`}
          bind:value={group.color}
        />
        <input
          type="text"
          name="groupName"
          placeholder={$translate('analytics.groupings.group_number', { values: { number: i + 1 } })}
          aria-label={$translate('analytics.groupings.group_number', { values: { number: i + 1 } })}
          bind:value={group.name}
          required
        />
        <span class="count">{accounts.filter((account) => assigned.get(account.id)?.id === group.id).length}</span>
        <button
          type="button"
          class="remove"
          aria-label={`${$translate('analytics.groupings.groups.delete')} ${label}`}
          on:click={() => (groups = groups.filter((item) => item.id !== group.id))}
        >
          <Icon name="mdi:delete-outline" size={1.25} />
        </button>
      </div>
    {/each}
  </div>
  {#if !groups.length}<p>{$translate('analytics.groupings.add_first')}</p>{/if}
</section>

<style>
  .heading,
  .group,
  button {
    display: flex;
    align-items: center;
  }
  .heading {
    justify-content: space-between;
    gap: 0.5rem;
  }
  h2 {
    font-size: 1rem;
    margin: 0;
  }
  button {
    border: 0;
    background: none;
    color: var(--active-color);
    padding: 0;
    gap: 0.25rem;
    font: inherit;
    cursor: pointer;
    min-height: 44px;
  }
  .list {
    border-radius: 0.875rem;
    background: var(--header-background-color);
    padding-left: 0.5rem;
  }
  .group + .group {
    border-top: 1px solid var(--border-color);
  }
  input[type='text'] {
    min-width: 0;
    flex: 1;
    background: none;
    color: inherit;
    font: inherit;
    border: 0;
    padding: 0.75rem 0.4rem;
  }
  input[type='text']:focus-visible {
    outline: 2px solid var(--active-color);
    outline-offset: -3px;
    border-radius: 0.6rem;
  }
  input[type='color'] {
    appearance: none;
    border: 0;
    padding: 8px;
    width: 42px;
    height: 42px;
    background: transparent;
    cursor: pointer;
    flex: none;
  }
  input[type='color']::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  input[type='color']::-webkit-color-swatch {
    border-radius: 50%;
    border: 1px solid var(--border-color);
  }
  input[type='color']::-moz-color-swatch {
    border-radius: 50%;
    border: 1px solid var(--border-color);
  }
  .remove {
    color: var(--red-color);
    width: 44px;
    justify-content: center;
  }
  .count,
  p {
    color: var(--secondary-text-color);
    font-size: 0.875rem;
    margin: 0;
  }
</style>
