<script lang="ts">
  import dayjs from 'dayjs';
  import Modal from '@ya-erm/svelte-ui/Modal';
  import Button from '@ya-erm/svelte-ui/Button';
  import ConfirmationActions from '#lib/ui/ConfirmationActions.svelte';
  import { subScreenHistory } from '#lib/ui/layout/subScreenHistory.js';
  import { fitDialogToViewport } from '#lib/ui/fitDialogToViewport.js';
  import { translate } from '#lib/translate/index.js';
  import { preset, type Period } from './period';

  export let period: Period;
  export let throughToday = false;
  const format = 'YYYY-MM-DD';
  let opened = false;
  let from = '',
    to = '';
  let months: number | undefined;
  const open = () => {
    from = period.start.format(format);
    to = period.end.format(format);
    months = period.months;
    opened = true;
  };
  const cancel = () => (opened = false);
  const select = (value: number) => {
    const range = preset(value, dayjs(), throughToday);
    months = value;
    from = range.start.format(format);
    to = range.end.format(format);
  };
  $: invalid = !!from && !!to && from > to;
  function apply() {
    if (!from || !to || invalid) return;
    period = { start: dayjs(from).startOf('day'), end: dayjs(to).endOf('day'), months };
    opened = false;
  }
  $: label = period.months
    ? $translate('analytics.months', { values: { count: period.months } })
    : period.start.format('DD.MM.YYYY') +
      (period.start.isSame(period.end, 'day') ? '' : ' – ' + period.end.format('DD.MM.YYYY'));
</script>

<button
  class="period"
  type="button"
  on:click={open}
  aria-label={`${$translate('analytics.period')}: ${label}`}
  data-testId="PeriodPicker"
>
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 2v6m10-6v6M3 11h18" /></svg
  >
  {label}
</button>

{#if opened}
  <Modal id="chart-period" bind:opened width={23}>
    <!-- svelte-ignore a11y_autofocus (Keep initial dialog focus off the preset buttons.) -->
    <h2 slot="header" id="chart-period.header" tabindex="-1" autofocus>{$translate('analytics.period')}</h2>
    <form class="flex-col gap-1" use:subScreenHistory={cancel} use:fitDialogToViewport on:submit|preventDefault={apply}>
      <div class="presets">
        {#each [1, 3, 6, 12, 24] as count (count)}
          <button type="button" aria-pressed={months === count} on:click={() => select(count)}
            >{$translate('analytics.months', { values: { count } })}</button
          >
        {/each}
      </div>
      <label
        >{$translate('analytics.categories.start_date')}
        <input
          type="date"
          name="from"
          min="0001-01-01"
          max="9999-12-31"
          required
          bind:value={from}
          on:input={() => (months = undefined)}
        />
      </label>
      <label
        >{$translate('analytics.categories.end_date')}
        <input
          type="date"
          name="to"
          min="0001-01-01"
          max="9999-12-31"
          required
          bind:value={to}
          on:input={() => (months = undefined)}
          aria-invalid={invalid}
        />
      </label>
      {#if invalid}<span role="alert">{$translate('analytics.invalid_range')}</span>{/if}
      <ConfirmationActions onCancel={cancel}>
        <Button type="submit" disabled={!from || !to || invalid} text={$translate('common.apply')} />
      </ConfirmationActions>
    </form>
  </Modal>
{/if}

<style>
  h2 {
    margin: 0 0 1rem;
    font-size: inherit;
    font-weight: 600;
    text-align: center;
    outline: none;
  }
  button,
  input {
    font: inherit;
    color: inherit;
    border: 1px solid var(--border-color);
    border-radius: 0.7rem;
    min-height: 2.6rem;
    background: var(--header-background-color);
    padding: 0.5rem 0.75rem;
  }
  button {
    cursor: pointer;
  }
  .period {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    min-width: 0;
    font-size: 0.95rem;
  }
  svg {
    color: var(--active-color);
    flex-shrink: 0;
  }
  .presets {
    display: flex;
    gap: 0.3rem;
    flex-wrap: wrap;
  }
  .presets button {
    font-size: 0.875rem;
    flex: 1;
    padding: 0.35rem;
    white-space: nowrap;
    min-height: 2.3rem;
  }
  .presets button[aria-pressed='true'] {
    background: var(--active-color);
    border-color: var(--active-color);
    color: white;
  }
  label {
    display: grid;
    gap: 0.4rem;
    grid-template-columns: minmax(0, 1fr);
  }
  input {
    box-sizing: border-box;
    appearance: none;
    max-width: 100%;
    min-width: 0;
    width: 100%;
    text-align: left;
  }
  [role='alert'] {
    color: var(--red-color);
  }
</style>
