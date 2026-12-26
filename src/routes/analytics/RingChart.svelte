<script lang="ts" module>
  import { minIconAngle, ringShares, ringTransition, type RingShare } from './ringTransition';

  export type Slice = {
    id: string;
    name: string;
    value: number;
    color: string;
    icon?: string;
    iconColor?: string;
    shortLabel?: string;
    hidden: boolean;
    unavailable?: boolean;
    children?: Slice[];
  };

  const point = (angle: number, radius: number) => [120 + radius * Math.sin(angle), 120 - radius * Math.cos(angle)];
  function arcs(items: (Slice & { iconOpacity?: number })[], total: number, radius: number) {
    let angle = 0;
    return items
      .filter((item) => item.value > 0)
      .map((item) => {
        const length = (item.value / total) * Math.PI * 2;
        const gap = Math.min(0.026, length * 0.15, Math.max(0.00001, (2 * Math.PI - length) * 0.15));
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
          iconOpacity: item.iconOpacity ?? Number(length > minIconAngle),
          path: `M${from.join(' ')} A${radius} ${radius} 0 ${length - gap > Math.PI ? 1 : 0} ${reverse ? 0 : 1} ${to.join(' ')}`,
        };
      });
  }

  // Keep one interactive path per category even while its share moves
  // between two positions. Fade the icon as the larger fragment changes.
  function animatedArcs(items: RingShare[]) {
    const byId = new Map<string, { largest: ReturnType<typeof arcs>[number]; second: number }>();
    for (const arc of arcs(items, 1, 96)) {
      const group = byId.get(arc.item.id);
      if (!group) {
        byId.set(arc.item.id, { largest: arc, second: 0 });
        continue;
      }
      const path = group.largest.path + ' ' + arc.path;
      if (arc.length > group.largest.length) {
        group.second = group.largest.length;
        group.largest = arc;
      } else {
        group.second = Math.max(group.second, arc.length);
      }
      group.largest.path = path;
    }
    return Array.from(byId.values(), ({ largest, second }) => {
      // Only limit an existing icon as its fragment runs out of space.
      const room = 1 + (largest.length - second - minIconAngle) / 0.08;
      return { ...largest, iconOpacity: Math.min(largest.iconOpacity, Math.max(0, room)) };
    });
  }
</script>

<script lang="ts">
  import { onDestroy } from 'svelte';
  import { cubicInOut } from 'svelte/easing';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { getAccountIconForeground } from '#lib/accountIconColor.js';
  import { formatMoney } from '#lib/utils/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';

  export let items: Slice[];
  export let currency: string;
  export let label: string;
  export let selectedId: string | null;
  export let onSelect: (id: string | null) => void;

  export let monthKey: string | null = null;

  let lastMonth: string | null = null;
  let previous: RingShare[] = [];
  let frame: number | undefined;
  let animated: RingShare[] | null = null;

  function stopMotion() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  onDestroy(stopMotion);

  function updateMonth(key: string | null, next: Slice[]) {
    stopMotion();
    const changed = key && lastMonth && key !== lastMonth;
    lastMonth = key;
    const source = animated ?? previous;
    previous = key ? ringShares(next) : [];
    if (!changed || typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animated = null;
      return;
    }
    const interpolate = ringTransition(source, previous);
    const start = performance.now();
    animated = source;
    function draw(now: number) {
      const t = Math.max(0, (now - start) / 360);
      if (t >= 1) {
        animated = null;
        frame = undefined;
        return;
      }
      animated = interpolate(cubicInOut(t));
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  $: updateMonth(monthKey, items);
  $: total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  $: grouped = items.some((item) => item.children);
  $: children = items.flatMap((item) => item.children ?? []);
  $: current = new Map([...items, ...children].filter((item) => item.value > 0).map((item) => [item.id, item]));
  $: slices = animated
    ? animatedArcs(animated)
    : grouped
      ? [...arcs(items, total, 102), ...arcs(children, total, 73)]
      : arcs(items, total, 96);
  $: selected =
    selectedId === null
      ? undefined
      : (current.get(selectedId) ?? items.find((item) => item.id === selectedId && item.unavailable));
  $: related = new Set([
    selected?.id,
    ...(selected?.children?.map((child) => child.id) ?? []),
    items.find((item) => item.children?.some((child) => child.id === selectedId))?.id,
  ]);
  $: hidden = selected?.hidden ?? items.some((item) => item.hidden);
  $: unavailable = selected ? selected.unavailable : !total && items.some((item) => item.unavailable);
  $: amount = unavailable ? '—' : formatMoney(selected?.value ?? total, { currency });
  function toggle(id: string) {
    if (current.has(id)) onSelect(selectedId === id ? null : id);
  }
</script>

<div class="ring" class:grouped class:animating={!!animated} data-testId="RingChart">
  <svg viewBox="0 0 240 240" role="group" aria-label={label}>
    {#if grouped}
      <circle cx="120" cy="120" r="102" stroke="var(--border-color)" stroke-width="26" fill="none" />
      <circle cx="120" cy="120" r="73" stroke="var(--border-color)" stroke-width="26" fill="none" />
    {:else}
      <circle cx="120" cy="120" r="96" stroke="var(--border-color)" stroke-width={total ? 37 : 34} fill="none" />
    {/if}
    {#each slices as { item, path, length }, index (item.id)}
      {@const target = current.get(item.id)}
      <path
        id={item.children ? `group-arc-${index}` : undefined}
        data-layer={item.children ? 'group' : grouped ? 'account' : undefined}
        d={path}
        fill="none"
        stroke={item.color}
        role="button"
        tabindex={target ? 0 : -1}
        aria-hidden={!target}
        class:muted={selected && !related.has(item.id)}
        aria-label={target
          ? `${target.name} · ${formatMoney((target.value / total) * 100, { maxPrecision: 1 })}%`
          : undefined}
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
  {#each slices as { item, x, y, iconOpacity } (item.id)}
    {#if (item.icon || item.shortLabel) && iconOpacity > 0}
      <span
        class="symbol"
        class:muted={selected && !related.has(item.id)}
        data-id={item.id}
        style:--visibility={iconOpacity}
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
    {#if !$$slots.label && selected}<span class="name">{selected.name}</span>{/if}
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
  path[aria-hidden='true'] {
    pointer-events: none;
  }
  .animating .symbol {
    opacity: var(--visibility);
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
