<script lang="ts">
  import { translate } from '#lib/translate/index.js';
  import AnalyticsBalancesVisibilityButton from '../AnalyticsBalancesVisibilityButton.svelte';
  export let circular = false;
  export let onToggle: () => void = () => {};
  $: label = $translate(circular ? 'analytics.strip' : 'analytics.ring');
</script>

<div class="flex items-center">
  <button type="button" aria-label={label} title={label} on:click={onToggle}>
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      {#if circular}
        <rect x="2" y="7" width="20" height="10" rx="2" />
        <path d="M10 7v10M16 7v10" />
      {:else}
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3v9l8 4" />
      {/if}
    </svg>
  </button>
  <AnalyticsBalancesVisibilityButton triState />
</div>

<style>
  button {
    display: grid;
    place-items: center;
    border: 0;
    background: transparent;
    color: var(--active-color);
    width: 3.5rem;
    height: 3.5rem;
    padding: 0;
    cursor: pointer;
  }
</style>
