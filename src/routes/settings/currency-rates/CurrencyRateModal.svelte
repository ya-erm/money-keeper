<script lang="ts" module>
  import { addIcon } from '@iconify/svelte';

  // Combine the Material Design Icons dollar and euro glyphs into a currency pair.
  addIcon('mk:currency-pair', {
    width: 24,
    height: 24,
    body: `
      <g transform="translate(-0.4 0.6) scale(0.61)"><path fill="currentColor" d="M7 15h2c0 1.08 1.37 2 3 2s3-.92 3-2c0-1.1-1.04-1.5-3.24-2.03C9.64 12.44 7 11.78 7 9c0-1.79 1.47-3.31 3.5-3.82V3h3v2.18C15.53 5.69 17 7.21 17 9h-2c0-1.08-1.37-2-3-2s-3 .92-3 2c0 1.1 1.04 1.5 3.24 2.03C14.36 11.56 17 12.22 17 15c0 1.79-1.47 3.31-3.5 3.82V21h-3v-2.18C8.47 18.31 7 16.79 7 15"/></g>
      <path d="M7 21 17 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      <g transform="translate(10 10.1) scale(0.59)"><path fill="currentColor" d="M15 18.5c-2.5 0-4.68-1.42-5.76-3.5H15l1-2H8.58c-.05-.33-.08-.66-.08-1s.03-.67.08-1H15l1-2H9.24A6.49 6.49 0 0 1 15 5.5c1.61 0 3.09.59 4.23 1.57L21 5.3A8.96 8.96 0 0 0 15 3c-3.92 0-7.24 2.5-8.5 6H3l-1 2h4.06c-.06.33-.06.66-.06 1s0 .67.06 1H3l-1 2h4.5c1.26 3.5 4.58 6 8.5 6c2.31 0 4.41-.87 6-2.3l-1.78-1.77c-1.13.98-2.6 1.57-4.22 1.57"/></g>
    `,
  });
</script>

<script lang="ts">
  import { v4 as uuid } from 'uuid';

  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import Input from '@ya-erm/svelte-ui/Input';

  import { currencyRatesService } from '#lib/data/index.js';
  import CurrencyField from '#lib/currencies/CurrencyField.svelte';
  import type { CurrencyRate } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import Modal from '#lib/ui/Modal.svelte';

  export let opened: boolean;
  export let item: CurrencyRate | null = null;

  let cur1 = item?.cur1 ?? '';
  let cur2 = item?.cur2 ?? '';
  let rate = `${item?.rate ?? 1}`;

  const swapCurrencies = () => {
    const tmp = cur1;
    cur1 = cur2;
    cur2 = tmp;
  };

  const getGlobalRate = async () => {
    const rates = await currencyRatesService.getGlobalCurrencyRates();
    const usdToCur1 = rates[cur1];
    const usdToCur2 = rates[cur2];
    if (!usdToCur1 || !usdToCur2) return;
    rate = (usdToCur2 / usdToCur1).toPrecision(4);
  };

  const onSave = async () => {
    if (!cur1 || !cur2) return;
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
      placeholderIcon="mk:currency-pair"
    />
    <CurrencyField
      name="cur2"
      label={$translate('currency_rates.currency2')}
      bind:value={cur2}
      placeholderIcon="mk:currency-pair"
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
      <Button slot="end" onClick={getGlobalRate} appearance="transparent">
        <Icon name="mdi:cached" />
      </Button>
    </Input>

    {#if cur1 && cur2}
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
      <Button text={$translate('common.save')} color="primary" type="submit" disabled={!cur1 || !cur2} />
    </div>
  </form>
</Modal>
