<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { conversionRates } from '#lib/currencies/conversionRates.js';
  import { currencyRatesStore } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import { findCurrencyRate } from '#lib/utils/findCurrencyRate.js';
  import CurrencyRateModal from '../settings/currency-rates/CurrencyRateModal.svelte';

  export let currencies: string[];
  export let floating = false;
  export let headerButton: HTMLButtonElement | undefined = undefined;
  export let collapsed = false;
  let mark: HTMLSpanElement;
  let closeButton: HTMLButtonElement;
  let opened = false;
  let selected = '';
  $: ({ mainCurrency, getRate, pending } = $conversionRates);
  $: missing = [...new Set(currencies)].filter((currency) => !getRate(currency));
  $: unresolved = missing.filter((currency) => !pending(currency));
  $: if (!unresolved.length) collapsed = false;

  export async function toggle() {
    if (!headerButton) {
      collapsed = !collapsed;
      return;
    }
    headerButton.getAnimations().forEach((animation) => animation.cancel());
    const button = headerButton.getBoundingClientRect();
    const origin = collapsed ? null : mark.getBoundingClientRect();
    collapsed = !collapsed;
    await tick();
    if (!collapsed) mark.closest('.analytics-scroll')?.scrollTo({ top: 0, behavior: 'instant' });
    (collapsed ? headerButton : closeButton).focus({ preventScroll: true });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Animate in the header so the scroll container cannot clip the icon on the way down.
    const icon = origin ?? mark.getBoundingClientRect();
    const x = icon.left - button.left + (icon.width - button.width) / 2;
    const y = icon.top - button.top + (icon.height - button.height) / 2;
    const motion = {
      duration: 320,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
    };
    const home = { translate: '0 0', scale: '1', visibility: 'visible' };
    const notice = { translate: `${x}px ${y}px`, scale: String(1.25 / 1.5), visibility: 'visible' };
    headerButton.animate(collapsed ? [notice, home] : [home, notice], motion);
    if (!collapsed) mark.animate({ visibility: ['hidden', 'hidden'] }, motion);
  }
</script>

{#if missing.length}
  <div class="notice" class:collapsed class:floating class:docked={!!headerButton}>
    <span class="mark" bind:this={mark} aria-hidden="true"><Icon name="mdi:alert-circle-outline" size={1.25} /></span>
    {#if unresolved.length && !(headerButton && collapsed)}
      <button
        bind:this={closeButton}
        class="toggle"
        type="button"
        aria-label={$translate(collapsed ? 'analytics.expand_rates' : 'analytics.collapse_rates')}
        aria-expanded={!collapsed}
        on:click={toggle}
      >
        {#if !collapsed}<Icon name="mdi:close" size={1.25} />{/if}
      </button>
    {/if}
    <div class="details" role="status" inert={collapsed} aria-hidden={collapsed}>
      <div class="content">
        {#if unresolved.length}
          {$translate('analytics.missing_rates')}
          {#each unresolved as currency (currency)}
            <button
              type="button"
              on:click={() => {
                selected = currency;
                opened = true;
              }}
            >
              {$translate('analytics.set_rate')}
              {currency} → {mainCurrency}
            </button>
          {/each}
        {:else}
          {$translate('common.loading')}
        {/if}
      </div>
    </div>
  </div>
{/if}

{#if opened}
  <CurrencyRateModal
    bind:opened
    item={findCurrencyRate($currencyRatesStore, mainCurrency, selected)}
    from={selected}
    to={mainCurrency}
  />
{/if}

<style>
  .notice {
    --motion: 320ms cubic-bezier(0.4, 0, 0.2, 1);
    position: relative;
    display: grid;
    grid-template-rows: 1fr;
    grid-column: 1 / -1;
    transition: grid-template-rows var(--motion);
  }
  .notice:not(.floating, .docked) {
    min-height: 44px;
  }
  .docked {
    margin-bottom: 10px;
    transition:
      grid-template-rows var(--motion),
      margin-bottom var(--motion);
  }
  .docked.collapsed {
    margin-bottom: 0;
  }
  .docked.collapsed .mark {
    visibility: hidden;
  }
  .docked.collapsed::before {
    opacity: 0;
  }
  .collapsed {
    grid-template-rows: 0fr;
  }
  .collapsed.floating {
    --lift: -49px;
  }
  .notice::before {
    content: '';
    position: absolute;
    inset: 0;
    box-sizing: border-box;
    min-height: 44px;
    border: 1px solid var(--border-color);
    border-radius: 0.5rem;
    background: var(--header-background-color);
    transition:
      inset var(--motion),
      transform var(--motion),
      border-radius var(--motion),
      box-shadow var(--motion);
  }
  .docked::before {
    min-height: 0;
    transition: opacity var(--motion);
  }
  .collapsed:not(.docked)::before {
    right: calc(100% - 44px);
    transform: translate(3px, var(--lift, 0px));
    border-radius: 22px;
    box-shadow: 0 3px 10px rgb(0 0 0 / 18%);
  }
  .details {
    position: relative;
    min-height: 0;
    overflow: hidden;
    transition: opacity 160ms 140ms;
  }
  .collapsed .details {
    opacity: 0;
    transition: opacity 110ms;
  }
  .content {
    padding: 0.875rem 0.875rem 0.875rem 2.8rem;
    font-size: 0.875rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .content::before {
    content: '';
    float: right;
    width: 30px;
    height: 1.3em;
  }
  .mark,
  .toggle {
    position: absolute;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    top: 0;
    z-index: 1;
    border-radius: 50%;
  }
  .mark {
    left: 3px;
    color: #df9233;
    pointer-events: none;
    transform: translateY(3px);
    transition: transform var(--motion);
  }
  .toggle {
    right: 0;
    color: var(--secondary-text-color);
    padding: 0;
    margin: 0;
  }
  .collapsed:not(.docked) .mark,
  .collapsed .toggle {
    left: 3px;
    transform: translateY(var(--lift, 0px));
  }
  .toggle:focus-visible {
    outline: 2px solid var(--active-color);
  }
  @media (prefers-reduced-motion: reduce) {
    .notice,
    .notice::before,
    .notice .details,
    .mark {
      transition: none;
    }
  }
  button {
    display: block;
    margin-top: 0.375rem;
    padding: 0.25rem 0;
    border: none;
    background: none;
    color: var(--active-color);
    font: inherit;
    font-weight: 600;
    text-align: start;
    cursor: pointer;
  }
</style>
