<script lang="ts">
  import { translate } from '#lib/translate/index.js';
  import DetailsPlaceholder from '#lib/ui/layout/DetailsPlaceholder.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';

  import Analytics from './Analytics.svelte';
</script>

<!-- Keep the overview and the empty details column when no report is selected. -->
<Layout customHeader title={$translate('analytics.title')}>
  <Analytics slot="overview" />
  <DetailsPlaceholder slot="details" />
</Layout>
