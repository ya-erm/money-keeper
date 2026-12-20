<script lang="ts">
  import { translate } from '#lib/translate/index.js';
  export let circular: boolean;
  export let onChange: (value: boolean) => void;
</script>

<div class="views">
  {#each [false, true] as ring (ring)}
    <button type="button" aria-pressed={circular === ring} on:click={() => onChange(ring)}>
      {$translate(ring ? 'analytics.ring' : 'analytics.strip')}
    </button>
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
  button {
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
  [aria-pressed='true'] {
    border-color: var(--active-color);
    color: var(--active-color);
    font-weight: 500;
  }
</style>
