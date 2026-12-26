<script lang="ts">
  import dayjs, { type Dayjs } from 'dayjs';

  import Button from '@ya-erm/svelte-ui/Button';
  import Input from '@ya-erm/svelte-ui/Input';
  import MultiSwitch from '@ya-erm/svelte-ui/MultiSwitch';

  import type { DateIntervalType } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Modal from '@ya-erm/svelte-ui/Modal';

  export let opened = false;

  export let intervalType: DateIntervalType;
  export let startDate: Dayjs;
  export let endDate: Dayjs;
  export let onChange: (value: { intervalType: DateIntervalType; startDate: Dayjs; endDate: Dayjs }) => void;

  const options = [
    { id: 'month', title: $translate('analytics.categories.monthly_interval') },
    { id: 'custom', title: $translate('analytics.categories.custom_interval') },
  ];

  let selectedIntervalType = intervalType;
  $: selected = options.find((item) => item.id === selectedIntervalType);

  const handleTypeChange = ({ id }: { id: string }) => {
    selectedIntervalType = id as DateIntervalType;
  };

  const handleCancel = () => {
    opened = false;
  };

  $: valid =
    selectedIntervalType === 'month' ||
    (startDate.isValid() && endDate.isValid() && !endDate.isBefore(startDate, 'day'));
  const handleAccept = () => {
    if (!valid) return;
    opened = false;
    onChange({
      intervalType: selectedIntervalType as DateIntervalType,
      startDate: startDate.isValid() ? startDate.startOf('day') : dayjs().startOf('month'),
      endDate: endDate.endOf('day'),
    });
  };
</script>

<Modal id="category-period" header={$translate('analytics.period')} bind:opened width={21}>
  <form class="flex-col gap-1">
    <MultiSwitch {options} {selected} onChange={handleTypeChange} />
    <Input
      type="date"
      label={$translate('analytics.categories.start_date')}
      value={startDate.format('YYYY-MM-DD')}
      onChange={(value) => (startDate = dayjs(value))}
      disabled={selectedIntervalType !== 'custom'}
    />
    <Input
      type="date"
      label={$translate('analytics.categories.end_date')}
      value={endDate.format('YYYY-MM-DD')}
      onChange={(value) => (endDate = dayjs(value))}
      disabled={selectedIntervalType !== 'custom'}
    />
    <div class="grid-col-2 gap-1">
      <Button text={$translate('common.cancel')} color="secondary" onClick={handleCancel} />
      <Button text={$translate('common.save')} disabled={!valid} color="primary" onClick={handleAccept} />
    </div>
  </form>
</Modal>
