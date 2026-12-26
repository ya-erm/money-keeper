<script lang="ts">
  import { translate } from '#lib/translate/index.js';
  import type { Dayjs } from 'dayjs';

  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';

  import type { DateIntervalType } from '#lib/data/interfaces.js';

  import DateIntervalModal from './DateIntervalModal.svelte';
  import { intervalEndStore, intervalStartStore, intervalTypeStore } from './store';

  $: intervalType = $intervalTypeStore;

  export let startDate: Dayjs;
  export let endDate: Dayjs;
  export let onChange: (value: { startDate: Dayjs; endDate: Dayjs }) => void;

  const handleChange = (value: { intervalType: DateIntervalType; startDate: Dayjs; endDate: Dayjs }) => {
    if (value.intervalType === 'month') {
      value.startDate = value.startDate.startOf('month');
      value.endDate = value.startDate.endOf('month');
    }
    intervalTypeStore.set(value.intervalType);
    intervalStartStore.set(value.startDate.format());
    intervalEndStore.set(value.endDate.format());
    onChange(value);
  };

  let opened = false;
  const open = () => (opened = true);

  function prevMonth() {
    startDate = startDate.subtract(1, 'month').startOf('month');
    endDate = endDate.subtract(1, 'month').endOf('month');
    onChange({ startDate, endDate });
  }

  function nextMonth() {
    startDate = startDate.add(1, 'month').startOf('month');
    endDate = endDate.add(1, 'month').endOf('month');
    onChange({ startDate, endDate });
  }
</script>

<div class="month-selector" class:compact={!!$$slots.default} class:custom={intervalType === 'custom'}>
  {#if intervalType !== 'custom'}
    <button type="button" class="arrow" aria-label={$translate('analytics.previous_month')} on:click={prevMonth}>
      <Icon name="mdi:chevron-left" />
    </button>
  {/if}
  <slot {open}>
    <Button color="white" appearance="transparent" onClick={open}>
      <h2 class="m-0">
        {#if intervalType === 'custom'}
          {startDate.format('DD.MM.YYYY')} - {endDate.format('DD.MM.YYYY')}
        {:else}
          {startDate.format('MMMM YYYY')}
        {/if}
      </h2>
    </Button>
  </slot>
  {#if intervalType !== 'custom'}
    <button type="button" class="arrow" aria-label={$translate('analytics.next_month')} on:click={nextMonth}>
      <Icon name="mdi:chevron-right" />
    </button>
  {/if}
</div>

{#if opened}<DateIntervalModal bind:opened {intervalType} {startDate} {endDate} onChange={handleChange} />{/if}

<style>
  .month-selector {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 1rem;
  }
  .compact {
    max-width: 24rem;
    margin: 0 auto;
    gap: 0;
  }
  .custom {
    grid-template-columns: minmax(0, 1fr);
  }
  .arrow {
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.8rem;
    border: 1px solid var(--border-color);
    color: inherit;
    background: var(--header-background-color);
    cursor: pointer;
    padding: 0;
  }
  .compact .arrow {
    width: 44px;
    height: 44px;
    background: transparent;
    border: none;
    color: var(--active-color);
  }
  .arrow:active {
    opacity: 0.6;
  }
</style>
