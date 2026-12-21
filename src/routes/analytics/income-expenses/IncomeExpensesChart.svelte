<script lang="ts">
  import PeriodPicker from '../PeriodPicker.svelte';
  import { preset, bucketUnit, calendarTicks } from '../period';
  import { incomeSeries, netColor } from './series';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';

  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';

  import { currencyRatesStore, memberSettingsStore, operationsStore, settingsStore } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import HiddenMoney from '#lib/ui/HiddenMoney.svelte';
  import { findRate, formatMoney } from '#lib/utils/index.js';
  import { formatHiddenMoney } from '#lib/utils/formatHiddenMoney.js';

  import Chart from '../balance/Chart.svelte';
  import { analyticsBalancesVisibilityMode } from '../store';

  type GradientContext = {
    chart: {
      ctx: CanvasRenderingContext2D;
      chartArea?: {
        top: number;
        bottom: number;
      };
    };
  };

  const createLineGradient =
    (topColor: string, bottomColor: string, fallbackColor: string) =>
    ({ chart }: GradientContext) => {
      if (!chart.chartArea) return fallbackColor;

      const gradient = chart.ctx.createLinearGradient(0, chart.chartArea.top, 0, chart.chartArea.bottom);
      gradient.addColorStop(0, topColor);
      gradient.addColorStop(1, bottomColor);

      return gradient;
    };

  const incomeLineGradient = createLineGradient('rgba(22, 163, 74, 0.28)', 'rgba(22, 163, 74, 0)', '#16a34a');
  const expensesLineGradient = createLineGradient('rgba(220, 38, 38, 0.26)', 'rgba(220, 38, 38, 0)', '#dc2626');

  $: currencyRates = $currencyRatesStore;
  $: settings = $memberSettingsStore;
  $: operations = $operationsStore;

  $: mainCurrency = settings?.currency ?? 'USD';
  $: balancesHidden = $settingsStore.hideBalances ?? false;

  $: findRateFn = (currency: string) => findRate(currencyRates, mainCurrency, currency);

  let period = preset(12);
  const modes = ['line', 'bar', 'net'] as const;
  let mode: (typeof modes)[number] = 'line';
  $: net = mode === 'net';
  $: isLineChart = mode === 'line';
  $: nextLabel = $translate(isLineChart ? 'analytics.bars' : net ? 'analytics.lines' : 'analytics.show_net');
  $: unit = bucketUnit(period);
  $: stats = incomeSeries(operations, period, findRateFn, $localAccountBalancesHidden);
  $: differences = stats.map((item) => Number((item.income - item.expenses).toFixed(8)));
  $: balanceDiff = differences.reduce((sum, value) => sum + value, 0);
  function changeChartType() {
    mode = modes[(modes.indexOf(mode) + 1) % modes.length];
  }

  $: amountsHidden =
    $analyticsBalancesVisibilityMode === 'hide' ||
    ($analyticsBalancesVisibilityMode !== 'show' && (balancesHidden || stats.some((item) => item.hidden)));
</script>

<div class="income-page">
  <div class="flex items-center justify-between gap-0.5">
    <PeriodPicker bind:period />
    <Button color="white" bordered onClick={changeChartType} title={nextLabel} aria-label={nextLabel}>
      {#if mode === 'bar'}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M2 11h20v2H2zM4 3h4v7H4zm6 11h4v6h-4zm6-9h4v5h-4z" />
        </svg>
      {:else}
        <Icon name={isLineChart ? 'mdi:chart-bar' : 'mdi:chart-line'} />
      {/if}
    </Button>
  </div>
  <div class="chart-container" data-mode={mode}>
    {#key mode}
      <Chart
        type={isLineChart ? 'line' : 'bar'}
        updateMode="none"
        data={{
          labels: stats.map((x) => x.date.format(unit === 'day' ? 'DD.MM' : unit === 'year' ? 'YYYY' : 'MMM YY')),
          datasets: net
            ? [
                {
                  label: $translate('analytics.net'),
                  data: differences,
                  backgroundColor: differences.map(netColor),
                  borderRadius: 4,
                },
              ]
            : [
                {
                  label: $translate('categories.incomings'),
                  data: stats.map((item) => item.income),
                  borderColor: '#16a34a',
                  backgroundColor: isLineChart ? incomeLineGradient : '#16a34a',
                  fill: isLineChart,
                  tension: isLineChart ? 0.35 : 0,
                  pointRadius: isLineChart ? 3 : 0,
                  borderRadius: isLineChart ? 0 : 4,
                },
                {
                  label: $translate('categories.outgoings'),
                  data: stats.map((item) => item.expenses),
                  borderColor: '#dc2626',
                  backgroundColor: isLineChart ? expensesLineGradient : '#dc2626',
                  fill: isLineChart,
                  tension: isLineChart ? 0.35 : 0,
                  pointRadius: isLineChart ? 3 : 0,
                  borderRadius: isLineChart ? 0 : 4,
                },
              ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            intersect: false,
          },
          plugins: {
            legend: {
              position: 'bottom',
              display: !net,
            },
            tooltip: {
              callbacks: {
                label: (context) =>
                  amountsHidden
                    ? `${context.dataset.label}: ${formatHiddenMoney(mainCurrency)}`
                    : `${context.dataset.label}: ${formatMoney(context.parsed.y ?? 0, { currency: mainCurrency })}`,
              },
            },
          },
          scales: {
            x: { ticks: calendarTicks(period, unit) },
            y: {
              beginAtZero: !isLineChart,
              position: 'right',
              ticks: {
                callback: (value) => (amountsHidden ? '' : value),
              },
            },
          },
        }}
      />
    {/key}
  </div>

  <div class="summary">
    <span>{$translate('analytics.income_expenses.total_diff')}:</span>
    <strong style:color={amountsHidden ? undefined : netColor(balanceDiff)}>
      {#if amountsHidden}
        <HiddenMoney currency={mainCurrency} />
      {:else}
        {formatMoney(balanceDiff, { currency: mainCurrency })}
      {/if}
    </strong>
  </div>
</div>

<style>
  .income-page {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem;
  }
  .chart-container {
    position: relative;
    min-height: 14rem;
    flex: 1;
  }
  .summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
</style>
