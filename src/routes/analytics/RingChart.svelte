<script lang="ts" module>
  export type Slice = {
    id: string;
    name: string;
    value: number;
    color: string;
    icon?: string;
    iconColor?: string;
    shortLabel?: string;
    hidden: boolean;
    children?: Slice[];
  };

  const point = (angle: number, radius: number) => [120 + radius * Math.sin(angle), 120 - radius * Math.cos(angle)];
  function arcs(items: Slice[], total: number, radius: number) {
    let angle = 0;
    return items
      .filter((item) => item.value > 0)
      .map((item) => {
        const length = (item.value / total) * Math.PI * 2;
        const gap = item.value === total ? 0.00001 : Math.min(0.026, length * 0.15);
        const start = point(angle + gap / 2, radius);
        const end = point(angle + length - gap / 2, radius);
        const [x, y] = point(angle + length / 2, radius);
        // Keep lettering on the lower half of the outer ring upright.
        const reverse = !!item.children && y > 120;
        const [from, to] = reverse ? [end, start] : [start, end];
        angle += length;
        return {
          item,
          x,
          y,
          length,
          path: `M${from.join(' ')} A${radius} ${radius} 0 ${length - gap > Math.PI ? 1 : 0} ${reverse ? 0 : 1} ${to.join(' ')}`,
        };
      });
  }
</script>

<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { getAccountIconForeground } from '#lib/accountIconColor.js';
  import { formatMoney } from '#lib/utils/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';

  export let items: Slice[];
  export let currency: string;
  export let label: string;
  export let selectedId: string | null;
  export let onSelect: (id: string | null) => void;

  $: total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  $: grouped = items.some((item) => item.children);
  $: children = items.flatMap((item) => item.children ?? []);
  $: slices = grouped ? [...arcs(items, total, 102), ...arcs(children, total, 73)] : arcs(items, total, 96);
  $: selected = slices.find(({ item }) => item.id === selectedId)?.item;
  $: related = new Set([
    selected?.id,
    ...(selected?.children?.map((child) => child.id) ?? []),
    items.find((item) => item.children?.some((child) => child.id === selectedId))?.id,
  ]);
  $: hidden = selected?.hidden ?? items.some((item) => item.hidden);
  $: amount = formatMoney(selected?.value ?? total, { currency });
  const toggle = (id: string) => onSelect(selectedId === id ? null : id);
</script>

<div class="ring" class:grouped data-testId="RingChart">
  <svg viewBox="0 0 240 240" role="group" aria-label={label}>
    {#if grouped}
      <circle cx="120" cy="120" r="102" stroke="var(--border-color)" stroke-width="26" fill="none" />
      <circle cx="120" cy="120" r="73" stroke="var(--border-color)" stroke-width="26" fill="none" />
    {:else}
      <circle cx="120" cy="120" r="96" stroke="var(--border-color)" stroke-width={total ? 37 : 34} fill="none" />
    {/if}
    {#each slices as { item, path, length }, index (item.id)}
      <path
        id={item.children ? `group-arc-${index}` : undefined}
        data-layer={item.children ? 'group' : grouped ? 'account' : undefined}
        d={path}
        fill="none"
        stroke={item.color}
        role="button"
        tabindex="0"
        class:muted={selected && !related.has(item.id)}
        aria-label={`${item.name} · ${formatMoney((item.value / total) * 100, { maxPrecision: 1 })}%`}
        aria-pressed={selectedId === item.id}
        data-id={item.id}
        on:click={() => toggle(item.id)}
        on:keydown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            toggle(item.id);
          }
        }}
      />
      {#if item.children && length * 102 > item.name.length * 6.5 + 9}
        <text
          aria-hidden="true"
          fill={getAccountIconForeground(item.color)}
          dy="3.5"
          text-anchor="middle"
          class:muted={selected && !related.has(item.id)}
        >
          <textPath href={`#group-arc-${index}`} startOffset="50%">{item.name}</textPath>
        </text>
      {/if}
    {/each}
  </svg>
  {#each slices as { item, x, y, length } (item.id)}
    {#if (item.icon || item.shortLabel) && length > 0.34}
      <span
        class="symbol"
        class:muted={selected && !related.has(item.id)}
        style:left={`${x / 2.4}%`}
        style:top={`${y / 2.4}%`}
        aria-hidden="true"
      >
        {#if item.icon}<Icon
            name={item.icon}
            size={1.25}
            color={item.iconColor ?? getAccountIconForeground(item.color)}
          />{:else}<span style:color={getAccountIconForeground(item.color)}>{item.shortLabel}</span>{/if}
      </span>
    {/if}
  {/each}
  <div class="center" class:withPeriod={!!$$slots.period} aria-live="polite">
    <slot name="period" />
    {#if !$$slots.label}<span class="name">{selected?.name ?? label}</span>{/if}
    <strong class:compact={amount.length > 12 && !hidden}
      >{#if hidden}<HiddenMoney {currency} size="sm" />{:else}{amount}{/if}</strong
    >
    <slot name="label" nameText={selected?.name ?? label} />
  </div>
</div>

<style>
  .ring {
    width: min(15.75rem, 100%);
    aspect-ratio: 1;
    container-type: inline-size;
    position: relative;
    margin: 0 auto;
  }
  .ring.grouped {
    width: min(19rem, 100%);
  }
  .grouped path {
    stroke-width: 25;
  }
  .grouped path:is([aria-pressed='true'], :focus-visible, :hover) {
    stroke-width: 28;
  }
  .grouped .center {
    inset: 30% 28%;
  }
  .grouped strong {
    font-size: min(1.2rem, 6.5cqi);
  }
  .grouped strong.compact {
    font-size: min(1rem, 5cqi);
  }
  text {
    pointer-events: none;
    font-size: 10px;
    font-weight: 500;
  }
  svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  path {
    -webkit-tap-highlight-color: transparent;
    outline: none;
    cursor: pointer;
    stroke-width: 36;
    transition:
      opacity 0.15s,
      stroke-width 0.15s;
  }
  path[aria-pressed='true'],
  path:focus-visible {
    stroke-width: 43;
  }
  path:focus-visible {
    filter: drop-shadow(0 0 1px var(--primary-text-color));
  }
  .muted {
    opacity: 0.36;
  }
  .symbol {
    font-weight: 500;
    font-size: 0.8rem;
    position: absolute;
    transform: translate(-50%, -50%);
    pointer-events: none;
    color: white;
    display: flex;
  }
  .center {
    pointer-events: none;
    position: absolute;
    inset: 23% 19%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 0.3rem;
  }
  .center.withPeriod {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 12cqi 9cqi 12cqi;
    align-content: center;
    justify-items: center;
    gap: 0;
  }
  .name {
    font-size: 0.875rem;
    color: var(--secondary-text-color);
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  strong {
    font-size: 1.28rem;
    letter-spacing: -0.03em;
    max-width: 100%;
    overflow-wrap: anywhere;
    line-height: 1.15;
  }
  strong.compact {
    font-size: 1rem;
  }
  .withPeriod strong {
    font-size: min(1.25rem, 7.7cqi);
    font-variant-numeric: tabular-nums;
  }
  .withPeriod strong.compact {
    font-size: min(1rem, 6.1cqi);
  }
  @media (hover: hover) {
    path:hover {
      stroke-width: 41;
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    path {
      transition: none;
    }
  }
</style>
