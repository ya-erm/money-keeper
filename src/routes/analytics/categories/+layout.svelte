<script lang="ts">
  import { onMount } from 'svelte';

  import { categoriesStore, memberSettingsStore, operationsStore, settingsStore } from '#lib/data/index.js';
  import type { CategoryWalletFilter } from '#lib/data/interfaces.js';
  import { participantsService, selectedParticipantStore } from '#lib/data/participants.js';
  import { walletsService, walletsStore } from '#lib/data/wallets.js';
  import { translate } from '#lib/translate/index.js';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import { getWalletColor } from '#lib/wallets/color.js';

  import AnalyticsBackButton from '../AnalyticsBackButton.svelte';
  import { resetAnalyticsBalancesVisibility } from '../store';
  import CategoriesAnalytics from './CategoriesAnalytics.svelte';
  import CategoryAnalyticsHeaderActions from './CategoryAnalyticsHeaderActions.svelte';
  import { initialWalletFilter, unallocatedWalletColor, unallocatedWalletId } from '#lib/wallets/distribution.js';

  import { page } from '#lib/page.js';
  import { route } from '#lib/routes.js';
  $: circular = $page.url.pathname === route('analytics.categories.chart');
  onMount(resetAnalyticsBalancesVisibility);

  let analytics: CategoriesAnalytics;
  let temporaryFilter: { workspace: string | null | undefined; filter: CategoryWalletFilter } | undefined;
  $: workspace = $settingsStore.selectedMember;
  $: participant = $selectedParticipantStore;
  $: filter = participant
    ? (participant.categoryWalletFilter ?? initialWalletFilter)
    : temporaryFilter && temporaryFilter.workspace === workspace
      ? temporaryFilter.filter
      : initialWalletFilter;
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
          color: unallocatedWalletColor,
        })
    : [];
  async function onApply(value: CategoryWalletFilter) {
    if (participant) {
      await participantsService.updatePreferences({ categoryWalletFilter: value });
    } else {
      temporaryFilter = { workspace, filter: value };
    }
  }
</script>

<Layout
  title={$translate('categories.title')}
  leftSlot={AnalyticsBackButton}
  rightSlot={CategoryAnalyticsHeaderActions}
  rightSlotProps={{
    circular,
    walletsEnabled,
    options,
    filter,
    onApply,
    onColors: circular && $categoriesStore.length ? () => analytics.openColors() : undefined,
  }}
>
  <slot />
  {#key circular}<CategoriesAnalytics bind:this={analytics} {circular} {walletsEnabled} {options} {filter} />{/key}
</Layout>
