<script lang="ts">
  import type { Account, Group } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import SearchInput from '#lib/ui/SearchInput.svelte';
  import GroupAccountListItem from './GroupAccountListItem.svelte';

  export let groups: Group[];
  export let accounts: Account[];
  export let assigned: Map<string, Group>;
  export let onAssign: (id: string, groupId: string) => void;
  let search = '';
  let onlyUnassigned = false;
  $: unassigned = accounts.filter((account) => !assigned.has(account.id)).length;
  $: query = search.trim().toLocaleLowerCase();
  $: ordered = [...accounts].sort((a, b) => Number(!!a.archived) - Number(!!b.archived));
  $: visible = ordered.filter(
    (account) =>
      (!onlyUnassigned || !assigned.has(account.id)) &&
      `${account.name} ${account.currency}`.toLocaleLowerCase().includes(query),
  );
</script>

<section class="flex-col gap-0.5">
  <div class="heading">
    <h2>{$translate('accounts.title')}</h2>
    <button type="button" aria-pressed={onlyUnassigned} on:click={() => (onlyUnassigned = !onlyUnassigned)}>
      {$translate('analytics.groupings.unassigned')} · {unassigned}
    </button>
  </div>
  <SearchInput bind:value={search} name="accountSearch" />
  <div class="list">
    {#each visible as account (account.id)}
      <GroupAccountListItem {account} {groups} group={assigned.get(account.id)} {onAssign} />
    {:else}
      <p>
        {onlyUnassigned && !unassigned
          ? $translate('analytics.groupings.complete')
          : $translate('common.nothing_found')}
      </p>
    {/each}
  </div>
</section>

<style>
  .heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  h2 {
    font-size: 1rem;
    margin: 0;
  }
  button {
    color: var(--active-color);
    background: none;
    border: 1px solid var(--border-color);
    border-radius: 1rem;
    padding: 0.4rem 0.8rem;
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    color: white;
    background: var(--active-color);
    border-color: var(--active-color);
  }
  .list {
    border-radius: 0.875rem;
    padding: 0 0.75rem;
    background: var(--header-background-color);
  }
  p {
    padding: 1rem 0;
    text-align: center;
    margin: 0;
    color: var(--secondary-text-color);
  }
</style>
