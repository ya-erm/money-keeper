<script lang="ts">
  import { goto } from '$app/navigation';
  import { route } from '#lib/routes.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import Analytics from '../../Analytics.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import AddGroupingButton from './AddGroupingButton.svelte';
  import GroupingList from './GroupingList.svelte';
</script>

<Layout
  section={Analytics}
  title={$translate('analytics.groupings.title')}
  leftSlot={HeaderBackButton}
  rightSlot={AddGroupingButton}
>
  <GroupingList
    onEdit={(grouping) => goto(route('analytics.accounts.groupings.edit') + '?id=' + encodeURIComponent(grouping.id))}
  />
</Layout>
