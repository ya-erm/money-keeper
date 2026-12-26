<script lang="ts">
  import { translate } from '#lib/translate/index.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import Settings from '../Settings.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';

  import AddCurrencyRateButton from './AddCurrencyRateButton.svelte';
  import CurrencyRatesList from './CurrencyRatesList.svelte';
</script>

<Layout
  section={Settings}
  sectionTitle={$translate('settings.title')}
  title={$translate('currency_rates.title')}
  leftSlot={HeaderBackButton}
  rightSlot={AddCurrencyRateButton}
>
  <div class="p-1">
    <CurrencyRatesList />
  </div>
</Layout>
