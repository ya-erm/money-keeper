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

<div class="month-selector flex gap-1 items-center justify-between">
  {#if intervalType !== 'custom'}
    <Button color="white" bordered aria-label={$translate('analytics.previous_month')} onClick={prevMonth}>
      <Icon name="mdi:chevron-left" />
    </Button>
  {/if}
  <div class="flex-1 flex-col">
    <Button color="white" appearance="transparent" onClick={() => (opened = true)}>
      <h2 class="m-0">
        {#if intervalType === 'custom'}
          {startDate.format('DD.MM.YYYY')} - {endDate.format('DD.MM.YYYY')}
        {:else}
          {startDate.format('MMMM YYYY')}
        {/if}
      </h2>
    </Button>
  </div>
  {#if intervalType !== 'custom'}
    <Button color="white" bordered aria-label={$translate('analytics.next_month')} onClick={nextMonth}>
      <Icon name="mdi:chevron-right" />
    </Button>
  {/if}
</div>

{#if opened}<DateIntervalModal bind:opened {intervalType} {startDate} {endDate} onChange={handleChange} />{/if}
