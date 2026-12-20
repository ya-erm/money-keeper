<script lang="ts">
  import { translate } from '#lib/translate/index.js';
  import { route } from '#lib/routes.js';
  export let circular: boolean;
  export let onChange: ((value: boolean) => void) | undefined = undefined;
</script>

<div class="views">
  {#each [false, true] as ring (ring)}
    {@const text = $translate(ring ? 'analytics.ring' : onChange ? 'analytics.strip' : 'analytics.list')}
    {#if onChange}
      <button type="button" aria-pressed={circular === ring} on:click={() => onChange?.(ring)}>{text}</button>
    {:else}
      <a
        href={route(ring ? 'analytics.categories.chart' : 'analytics.categories')}
        aria-current={circular === ring ? 'page' : undefined}>{text}</a
      >
    {/if}
  {/each}
</div>

<style>
  .views {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1.3rem;
    background: var(--header-background-color);
    border-bottom: 1px solid var(--border-color);
  }
  button,
  a {
    background: transparent;
    cursor: pointer;
    text-decoration: none;
    color: var(--secondary-text-color);
    font: inherit;
    font-size: 0.95rem;
    padding: 0.75rem 0.4rem;
    border: none;
    border-bottom: 2px solid transparent;
  }
  [aria-current='page'],
  [aria-pressed='true'] {
    border-color: var(--active-color);
    color: var(--active-color);
    font-weight: 500;
  }
</style>
