<script lang="ts">
  import PeriodPicker from '../PeriodPicker.svelte';
  import { preset, bucketUnit, calendarTicks } from '../period';
  import { incomeSeries, netColor, gain, loss } from './series';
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
  let chartType: 'line' | 'bar' = 'line';
  let net = false;
  $: unit = bucketUnit(period);
  $: stats = incomeSeries(operations, period, findRateFn, $localAccountBalancesHidden);
  $: differences = stats.map((item) => Number((item.income - item.expenses).toFixed(8)));
  $: balanceDiff = differences.reduce((sum, value) => sum + value, 0);
  const changeChartType = () => {
    chartType = chartType === 'line' ? 'bar' : 'line';
  };

  // Split the stroke at the axis itself, including segments which cross zero between two dates.
  function netStroke({ chart }: { chart: import('chart.js').Chart }) {
    const area = chart.chartArea;
    if (!area || area.height === 0) return gain;
    const zero = Math.max(0, Math.min(1, (chart.scales.y.getPixelForValue(0) - area.top) / area.height));
    const gradient = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    gradient.addColorStop(0, gain);
    gradient.addColorStop(zero, gain);
    gradient.addColorStop(zero, loss);
    gradient.addColorStop(1, loss);
    return gradient;
  }

  $: amountsHidden =
    $analyticsBalancesVisibilityMode === 'hide' ||
    ($analyticsBalancesVisibilityMode !== 'show' && (balancesHidden || stats.some((item) => item.hidden)));

  $: isLineChart = chartType === 'line';
</script>

<div class="income-page">
  <div class="modes">
    <button type="button" aria-pressed={!net} on:click={() => (net = false)}
      >{$translate('analytics.comparison')}</button
    >
    <button type="button" aria-pressed={net} on:click={() => (net = true)}>{$translate('analytics.net')}</button>
  </div>
  <div class="flex items-center justify-between gap-0.5">
    <PeriodPicker bind:period />
    <Button
      color="white"
      bordered
      onClick={changeChartType}
      title={$translate(isLineChart ? 'analytics.bars' : 'analytics.lines')}
      aria-label={$translate(isLineChart ? 'analytics.bars' : 'analytics.lines')}
    >
      <Icon name={isLineChart ? 'mdi:chart-bar' : 'mdi:chart-line'} />
    </Button>
  </div>
  <div class="chart-container">
    {#key chartType + net}
      <Chart
        type={chartType}
        updateMode="none"
        data={{
          labels: stats.map((x) => x.date.format(unit === 'day' ? 'DD.MM' : unit === 'year' ? 'YYYY' : 'MMM YY')),
          datasets: net
            ? [
                {
                  label: $translate('analytics.net'),
                  data: differences,
                  backgroundColor: isLineChart ? 'transparent' : differences.map(netColor),
                  borderColor: isLineChart ? netStroke : differences.map(netColor),
                  fill: isLineChart
                    ? { target: 'origin', above: 'rgba(22,163,74,.14)', below: 'rgba(220,53,69,.13)' }
                    : false,
                  pointBackgroundColor: differences.map(netColor),
                  pointBorderColor: differences.map(netColor),
                  pointRadius: stats.length > 40 ? 1 : 3.5,
                  borderRadius: isLineChart ? 0 : 4,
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
              beginAtZero: net,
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
  .modes {
    display: grid;
    grid-template-columns: 1.55fr 1fr;
    border-radius: 0.75rem;
    padding: 0.2rem;
    background: var(--border-color);
  }
  .modes button {
    cursor: pointer;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 0.95rem;
    border: none;
    border-radius: 0.6rem;
    padding: 0.52rem 0.1rem;
  }
  .modes button[aria-pressed='true'] {
    background: var(--header-background-color);
    box-shadow: 0 1px 3px #0001;
  }
  .summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
</style>
