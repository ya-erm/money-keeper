<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { categoryForeground, categoryPalette } from '#lib/categoryColor.js';
  import { translate } from '#lib/translate/index.js';

  export let icon: string;
  export let color: string | undefined;
  export let automatic: string;
  export let onChange: (value: string | undefined) => void;
  $: previewColor = color ?? automatic;
</script>

<div class="previews">
  {#each [false, true] as dark (dark)}
    <div class="preview" class:dark>
      <span style:background-color={previewColor}>
        <Icon name={icon} color={categoryForeground(previewColor)} size={1.5} />
      </span>
      {$translate(dark ? 'settings.theme.dark' : 'settings.theme.light')}
    </div>
  {/each}
</div>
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
  .previews {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border: 1px solid var(--border-color);
    border-radius: 0.85rem;
    overflow: hidden;
  }
  .preview {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.65rem 0;
    font-size: 0.88rem;
    background: white;
    color: #111;
  }
  .preview.dark {
    background: #121212;
    color: white;
  }
  .preview span {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px #8883;
  }
  @media (max-width: 360px) {
    .preview {
      flex-direction: column;
      gap: 0.25rem;
    }
  }
  .color-heading {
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
    width: 1.85rem;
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
