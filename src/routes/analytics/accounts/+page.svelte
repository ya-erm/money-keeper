<script lang="ts">
  import { onMount } from 'svelte';

  import { translate } from '#lib/translate/index.js';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import AnalyticsBackButton from '../AnalyticsBackButton.svelte';
  import AccountsAnalyticsHeaderActions from './AccountsAnalyticsHeaderActions.svelte';
  import { resetAnalyticsBalancesVisibility } from '../store';
  import AccountsAnalytics from './AccountsAnalytics.svelte';

  let circular = false;
  onMount(resetAnalyticsBalancesVisibility);
</script>

<Layout
  title={$translate('accounts.title')}
  leftSlot={AnalyticsBackButton}
  rightSlot={AccountsAnalyticsHeaderActions}
  rightSlotProps={{ circular, onToggle: () => (circular = !circular) }}
>
  <AccountsAnalytics {circular} />
</Layout>
