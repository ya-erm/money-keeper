<script lang="ts">
  import { categoryPalette } from '#lib/categoryColor.js';
  import { translate } from '#lib/translate/index.js';

  export let color: string | undefined;
  export let automatic: string;
  export let onChange: (value: string | undefined) => void;
  $: previewColor = color ?? automatic;
</script>

<div class="color-heading">
  <label class="picker">
    {$translate('categories.custom_color')}
    <input
      type="color"
      name="category-color"
      aria-label={$translate('categories.custom_color')}
      value={previewColor}
      on:input={(event) => onChange(event.currentTarget.value)}
    />
  </label>
  <button type="button" class="auto" aria-pressed={!color} on:click={() => onChange(undefined)}>
    {$translate('categories.auto_color')}
  </button>
</div>
<div class="colors" role="group" aria-label={$translate('categories.color')}>
  {#each categoryPalette as swatch (swatch)}
    <button
      type="button"
      class="swatch"
      aria-label={swatch}
      aria-pressed={color === swatch}
      style:--swatch={swatch}
      on:click={() => onChange(swatch)}
    ></button>
  {/each}
</div>

<style>
  .color-heading,
  .colors {
    --swatch-size: 1.85rem;
  }
  .color-heading {
    /* Match the inset of the centered circles in the six-column grid. */
    padding-inline: calc((100% / 6 - var(--swatch-size)) / 2);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .auto,
  .swatch {
    font: inherit;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .auto {
    margin-left: auto;
    padding: 0.5rem 0 0.5rem 0.5rem;
    color: var(--active-color);
    font-size: 0.9rem;
  }
  .auto[aria-pressed='true']::before {
    content: '✓ ';
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .swatch,
  .picker {
    position: relative;
    display: grid;
    place-items: center;
    padding: 0;
    height: 2.75rem;
  }
  .swatch::before,
  .picker::before {
    content: '';
    width: var(--swatch-size);
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: inset 0 0 0 1px #8883;
  }
  .swatch[aria-pressed='true']::before {
    outline: 2px solid var(--swatch);
    outline-offset: 2px;
  }
  .picker {
    display: flex;
    gap: 0.4rem;
    color: var(--active-color);
    font-size: 0.9rem;
  }
  .picker::before {
    width: 1.2rem;
    background: conic-gradient(#ff5353, #ffcd41, #5bdc82, #42cbff, #7254e6, #f451bf, #ff5353);
  }
  .picker input {
    position: absolute;
    inset: 0;
    opacity: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
  }
  .picker:focus-within {
    outline: 2px solid var(--active-color);
  }
</style>
