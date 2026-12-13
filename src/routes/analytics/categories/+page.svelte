<script lang="ts">
  import { onMount } from 'svelte';

  import { memberSettingsStore, operationsStore, settingsStore } from '#lib/data/index.js';
  import { walletsService, walletsStore } from '#lib/data/wallets.js';
  import { translate } from '#lib/translate/index.js';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import { getWalletColor } from '#lib/wallets/color.js';

  import AnalyticsBackButton from '../AnalyticsBackButton.svelte';
  import { resetAnalyticsBalancesVisibility } from '../store';
  import CategoriesAnalytics from './CategoriesAnalytics.svelte';
  import CategoryAnalyticsHeaderActions from './CategoryAnalyticsHeaderActions.svelte';
  import { initialWalletFilter, unallocatedWalletId, type WalletFilter } from './walletDistribution';

  onMount(resetAnalyticsBalancesVisibility);

  let preference: { workspace: string | null | undefined; filter: WalletFilter } | undefined;
  $: workspace = $settingsStore.selectedMember;
  $: filter = preference && preference.workspace === workspace ? preference.filter : initialWalletFilter;
  $: walletsEnabled = $memberSettingsStore?.walletsEnabled ?? false;
  $: usedWalletIds = new Set(
    walletsEnabled
      ? $operationsStore.flatMap(
          (operation) => operation.walletAllocation?.shares.map(({ walletId }) => walletId) ?? [],
        )
      : [],
  );
  $: options = walletsEnabled
    ? [...$walletsStore, ...walletsService.deletedItems.filter(({ id }) => usedWalletIds.has(id))]
        .map((wallet) => ({ id: wallet.id, name: wallet.name, color: getWalletColor(wallet) }))
        .concat({
          id: unallocatedWalletId,
          name: $translate('wallets.unallocated'),
          color: 'var(--secondary-text-color)',
        })
    : [];
  const onApply = (value: WalletFilter) => (preference = { workspace, filter: value });
</script>

<Layout
  title={$translate('categories.title')}
  leftSlot={AnalyticsBackButton}
  rightSlot={CategoryAnalyticsHeaderActions}
  rightSlotProps={{ walletsEnabled, options, filter, onApply }}
>
  <CategoriesAnalytics {walletsEnabled} {options} {filter} />
</Layout>
