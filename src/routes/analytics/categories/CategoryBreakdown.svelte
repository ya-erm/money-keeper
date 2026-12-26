<script lang="ts" module>
  export type BreakdownRow = {
    id: string | null;
    name: string;
    sum: number;
    percent: number;
    hideAmount: boolean;
    unavailable?: boolean;
    color?: string;
    muted?: boolean;
  };
</script>

<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { translate } from '#lib/translate/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { formatMoney } from '#lib/utils/index.js';

  export let id: string;
  export let title: string;
  export let rows: BreakdownRow[];
  export let currency: string;
  export let expanded = true;
</script>

<section class="breakdown" aria-labelledby={`${id}-title`}>
  <h3>
    <button type="button" aria-expanded={expanded} aria-controls={id} on:click={() => (expanded = !expanded)}>
      <span class="title" id={`${id}-title`}>{title}</span>
      <span class="toggle">
        {$translate(expanded ? 'common.hide' : 'common.show')}
        <Icon name={expanded ? 'mdi:chevron-up' : 'mdi:chevron-down'} />
      </span>
    </button>
  </h3>
  <ul {id} hidden={!expanded}>
    {#each rows as row (row.id)}
      <li>
        <div class="label">
          {#if row.color}<span class="swatch" style:background-color={row.color} aria-hidden="true"></span>{/if}
          <span class="name" class:muted={row.muted}>{row.name}</span>
        </div>
        <div class="values">
          <span>
            {#if row.hideAmount}<HiddenMoney {currency} />{:else if row.unavailable}—{:else}{formatMoney(row.sum, {
                currency,
              })}{/if}
          </span>
          <span class="percentage"
            >{row.unavailable ? '—' : `${formatMoney(row.percent, { maxPrecision: row.percent > 10 ? 0 : 1 })}%`}</span
          >
        </div>
      </li>
    {/each}
  </ul>
</section>

<style>
  .breakdown {
    padding: 1rem;
    border-bottom: 1px solid var(--border-color);
  }
  h3 {
    margin: 0;
    font: inherit;
  }
  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--primary-text-color);
    font: inherit;
    cursor: pointer;
    text-align: start;
  }
  @media (hover: hover) {
    button:hover {
      color: var(--active-color);
    }
  }
  .title {
    font-weight: 700;
  }
  .toggle {
    display: inline-flex;
    align-items: center;
    font-size: 0.875rem;
    white-space: nowrap;
  }
  ul {
    list-style: none;
    margin: 0.75rem 0 0;
    padding: 0;
  }
  ul:not([hidden]) {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content;
    align-items: baseline;
    gap: 1rem;
  }
  .label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .swatch {
    flex: 0 0 0.625rem;
    height: 0.625rem;
    border-radius: 50%;
  }
  .muted {
    color: var(--secondary-text-color);
    font-style: italic;
  }
  .values {
    display: grid;
    grid-template-columns: minmax(6rem, auto) minmax(2.75rem, max-content);
    align-items: center;
    column-gap: 0.5rem;
    text-align: right;
  }
  .percentage {
    color: var(--secondary-text-color);
  }
</style>
