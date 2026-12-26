<script lang="ts">
  import { onMount } from 'svelte';

  import { settingsService, settingsStore } from '#lib/data/index.js';
  import { handleError } from '#lib/utils/index.js';
  import { translate } from '#lib/translate/index.js';
  import Analytics from '../Analytics.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import AnalyticsBackButton from '../AnalyticsBackButton.svelte';
  import AccountsAnalyticsHeaderActions from './AccountsAnalyticsHeaderActions.svelte';
  import { resetAnalyticsBalancesVisibility } from '../store';
  import AccountsAnalytics from './AccountsAnalytics.svelte';

  $: circular = $settingsStore.accountAnalyticsCircular ?? true;

  function onToggle() {
    settingsService.updateSettings({ accountAnalyticsCircular: !circular }).catch(handleError);
  }

  onMount(resetAnalyticsBalancesVisibility);
</script>

<Layout
  section={Analytics}
  title={$translate('accounts.title')}
  leftSlot={AnalyticsBackButton}
  rightSlot={AccountsAnalyticsHeaderActions}
  rightSlotProps={{ circular, onToggle }}
>
  <AccountsAnalytics {circular} />
</Layout>
