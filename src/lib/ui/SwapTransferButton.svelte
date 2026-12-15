<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { translate } from '#lib/translate/index.js';

  export let disabled = false;
  export let onSwap: () => void;
</script>

<div class="destination">
  <button
    type="button"
    data-testId="SwapTransferButton"
    aria-label={$translate('transactions.swap_direction')}
    title={$translate('transactions.swap_direction')}
    {disabled}
    on:click={onSwap}
  >
    <span><Icon name="mdi:swap-vertical" size={1.5} /></span>
  </button>
  <slot />
</div>

<style>
  .destination {
    position: relative;
  }
  button {
    position: absolute;
    top: -1rem;
    left: 50%;
    transform: translateX(-50%);
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.5rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--active-color);
    cursor: pointer;
  }
  span {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    border: 1px solid var(--border-color);
    background: var(--header-background-color);
  }
  button:active span {
    border-color: currentColor;
  }
  button:disabled {
    opacity: 0.4;
    cursor: default;
  }
</style>
