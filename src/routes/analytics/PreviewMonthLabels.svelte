<script lang="ts">
  import { activeLocale } from '#lib/translate/index.js';
  import { buckets, preset } from './period';

  const months = buckets(preset(12), 'month');
  $: locale = $activeLocale === 'ru-RU' ? 'ru' : 'en';
</script>

<div class="month-labels" aria-hidden="true">
  {#each months as month (month)}
    <span>{month.locale(locale).format('MMM').replace('.', '').slice(0, 3)}</span>
  {/each}
</div>

<style>
  .month-labels {
    display: flex;
    justify-content: space-between;
    color: var(--secondary-text-color);
    font-size: 0.5rem;
    line-height: 1;
  }
  span {
    width: 1rem;
    text-align: center;
  }
</style>
