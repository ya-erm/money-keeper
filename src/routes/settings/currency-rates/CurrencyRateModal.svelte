<script lang="ts">
  import { v4 as uuid } from 'uuid';

  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import Input from '@ya-erm/svelte-ui/Input';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { findRate } from '#lib/utils/findRate.js';

  import { currencyRatesService } from '#lib/data/index.js';
  import CurrencyField from '#lib/currencies/CurrencyField.svelte';
  import type { CurrencyRate } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Modal from '#lib/ui/Modal.svelte';

  export let opened: boolean;
  export let item: CurrencyRate | null = null;

  export let from = '';
  export let to = '';
  let cur1 = item?.cur1 ?? from;
  let cur2 = item?.cur2 ?? to;
  let rate = `${item?.rate ?? (from ? '' : 1)}`;
  $: valid = cur1 && cur2 && cur1 !== cur2 && Number.isFinite(Number(rate)) && Number(rate) > 0;

  const swapCurrencies = () => {
    const tmp = cur1;
    cur1 = cur2;
    cur2 = tmp;
  };

  const getGlobalRate = async () => {
    const rates = await currencyRatesService.getGlobalCurrencyRates().catch(() => undefined);
    const value = findRate([], cur2, cur1, rates);
    if (value) rate = value.toPrecision(4);
    else showErrorToast($translate('currency_rates.unavailable'));
  };

  const onSave = async () => {
    if (!valid) return;
    if (!item) {
      item = { id: uuid(), cur1, cur2, rate: Number(rate) };
    }
    currencyRatesService.save({ ...item, cur1, cur2, rate: Number(rate) });
    opened = false;
  };

  const onDelete = async () => {
    if (!item) return;
    currencyRatesService.delete(item);
    opened = false;
  };
</script>

<Modal
  header={item ? `${item.cur1} / ${item.cur2}` : $translate('currency_rates.new_currency_rate')}
  bind:opened
  width={20}
>
  <form class="flex-col gap-1 container" on:submit|preventDefault={onSave}>
    <input name="id" value={item?.id} readonly class="hidden" />
    <CurrencyField
      name="cur1"
      label={$translate('currency_rates.currency1')}
      bind:value={cur1}
      placeholderIcon="ic:outline-currency-exchange"
      iconSize={1.5}
    />
    <CurrencyField
      name="cur2"
      label={$translate('currency_rates.currency2')}
      bind:value={cur2}
      placeholderIcon="ic:outline-currency-exchange"
      iconSize={1.5}
    />
    <Input
      name="rate"
      type="number"
      inputmode="decimal"
      label={$translate('currency_rates.rate')}
      bind:value={rate}
      step="any"
      required
    >
      <Button slot="end" onClick={getGlobalRate} appearance="transparent" disabled={!cur1 || !cur2 || cur1 === cur2}>
        <Icon name="mdi:cached" />
      </Button>
    </Input>

    {#if valid}
      <div class="flex gap-1 items-center">
        <div class="flex-grow flex-col gap-0.5">
          <div>1 {cur1} = {rate} {cur2}</div>
          <div>1 {cur2} = {(1 / Number(rate)).toFixed(4)} {cur1}</div>
        </div>
        <Button onClick={swapCurrencies} appearance="transparent" bordered>
          <Icon name="mdi:swap-vertical" />
        </Button>
      </div>
    {/if}

    <div class="grid-col-2 gap-1">
      {#if !!item}
        <Button onClick={onDelete} text={$translate('common.delete')} color="danger" />
      {:else}
        <Button text={$translate('common.cancel')} color="secondary" onClick={() => (opened = false)} />
      {/if}
      <Button text={$translate('common.save')} color="primary" type="submit" disabled={!valid} />
    </div>
  </form>
</Modal>
