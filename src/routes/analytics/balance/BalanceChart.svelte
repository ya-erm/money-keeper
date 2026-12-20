<script lang="ts">
  import dayjs from 'dayjs';
  import PeriodPicker from '../PeriodPicker.svelte';
  import { preset, bucketUnit } from '../period';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';

  import Button from '@ya-erm/svelte-ui/Button';
  import Icon from '@ya-erm/svelte-ui/Icon';

  import {
    accountsStore,
    currencyRatesStore,
    memberSettingsStore,
    operationsStore,
    settingsStore,
  } from '#lib/data/index.js';
  import { type Account } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';

  import {
    findRate,
    formatHiddenMoney,
    formatMoney,
    hasHiddenBalanceAccount,
    isBalanceHidden,
  } from '#lib/utils/index.js';

  import BalanceChartLegend from './BalanceChartLegend.svelte';
  import Chart from './Chart.svelte';
  import { getAccountBalanceChartData } from './chartData';
  import { analyticsBalancesVisibilityMode } from '../store';

  $: currencyRates = $currencyRatesStore ?? [];
  $: accounts = $accountsStore ?? [];
  $: operations = $operationsStore ?? [];
  $: settings = $memberSettingsStore;

  $: accountsOrder = settings?.accountsOrder ?? [];

  const getAccountOrder = (account: Account) => {
    const index = accountsOrder.findIndex((id) => id === account.id);
    return index < 0 ? accounts.length : index;
  };

  $: sortedAccounts = accounts
    .slice()
    .sort((a, b) => getAccountOrder(a) - getAccountOrder(b))
    .reverse();

  $: mainCurrency = settings?.currency ?? 'USD';

  $: findRateFn = (currency: string) => findRate(currencyRates, mainCurrency, currency);

  let period = preset(12, dayjs(), true);
  $: step = bucketUnit(period, true);

  let legendVisible = false;

  let selectedIds: string[] | undefined;
  $: selectedAccounts = selectedIds ?? accounts.map((account) => account.id);

  const handleAccountCheckedApply = (value: string[]) => {
    selectedIds = value;
    legendVisible = false;
  };

  $: filteredAccounts = sortedAccounts.filter((account) => selectedAccounts.includes(account.id));
  $: chartAmountsHidden =
    $analyticsBalancesVisibilityMode === 'hide' ||
    ($analyticsBalancesVisibilityMode !== 'show' &&
      hasHiddenBalanceAccount($settingsStore, filteredAccounts, $localAccountBalancesHidden));

  $: items = getAccountBalanceChartData({
    operations,
    accounts: filteredAccounts,
    startDate: period.start,
    step,
    endDate: period.end,
    findRateFn,
  });
</script>

<div class="balance-page">
  <div class="flex items-center justify-between gap-0.5">
    <PeriodPicker bind:period throughToday />
    <Button
      color="white"
      bordered
      aria-label={$translate('analytics.balance.legend')}
      onClick={() => (legendVisible = true)}
    >
      <Icon name="mdi:format-list-bulleted" />
    </Button>
  </div>
  <div class="chart-container">
    <Chart
      type="line"
      updateMode="none"
      data={{
        labels: items.map((x) =>
          dayjs(x.date).format(step === 'day' ? 'DD.MM.YYYY' : step === 'month' ? 'MMM YYYY' : 'YYYY'),
        ),
        datasets: filteredAccounts.map((account) => ({
          label: account.name,
          data: items.map((item) => item.accountBalance[account.id].ratedBalance),
          backgroundColor: account.color ?? 'gray',
          borderColor: account.color ?? 'gray',
          fill: true,
          pointRadius: items.length === 1 ? 4 : 0,
        })),
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            stacked: true,
            beginAtZero: true,
            position: 'right',
            grid: { z: 1 },
            ticks: {
              callback: (value) => (chartAmountsHidden ? '' : value),
            },
          },
          x: {
            grid: { z: 1 },
            ticks: {
              maxTicksLimit: 7,
              maxRotation: 40,
              callback: (_value, index) =>
                dayjs(items[index].date).format(
                  step === 'year' ? 'YYYY' : step === 'month' ? 'MMM YY' : items.length > 365 ? 'MMM YY' : 'DD.MM',
                ),
            },
          },
        },
        elements: {
          line: { tension: 0.1 },
        },
        interaction: {
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label: (context) =>
                $analyticsBalancesVisibilityMode === 'hide' ||
                ($analyticsBalancesVisibilityMode !== 'show' &&
                  isBalanceHidden($settingsStore, filteredAccounts[context.datasetIndex], $localAccountBalancesHidden))
                  ? `${context.dataset.label}: ${formatHiddenMoney(mainCurrency)}`
                  : `${context.dataset.label}: ${formatMoney(context.parsed.y ?? 0, { currency: mainCurrency })}`,
            },
          },
        },
      }}
    />
  </div>
</div>

<SubScreen
  visible={legendVisible}
  title={$translate('analytics.balance.legend')}
  onBack={() => (legendVisible = false)}
>
  <BalanceChartLegend
    accounts={sortedAccounts.slice().reverse()}
    onApply={handleAccountCheckedApply}
    {selectedAccounts}
  />
</SubScreen>

<style>
  .balance-page {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem;
  }
  .chart-container {
    min-height: 14rem;
    flex: 1;
    position: relative;
  }
</style>
