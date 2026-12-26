<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '#lib/page.js';
  import { $initialized as dataInitialized } from '#lib/data/initialized.js';
  import { groupingsStore } from '#lib/data/index.js';
  import { route } from '#lib/routes.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import Analytics from '../../../Analytics.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import Button from '@ya-erm/svelte-ui/Button';
  import { getSearchParam } from '#lib/utils/index.js';
  import { newGrouping } from '../model';
  import EditGroupForm from './EditGroupForm.svelte';
  import GroupingNotFound from './GroupingNotFound.svelte';

  let canSave = false;
  $: id = getSearchParam($page, 'id');
  $: grouping = id ? $groupingsStore.find((item) => item.id === id) : newGrouping();
</script>

<Layout
  section={Analytics}
  title={$translate(id ? 'analytics.groupings.edit' : 'analytics.groupings.new_grouping')}
  leftSlot={HeaderBackButton}
  rightSlot={grouping ? Button : null}
  rightSlotProps={{
    text: $translate('common.done'),
    appearance: 'transparent',
    type: 'submit',
    form: 'grouping-editor',
    disabled: !canSave,
  }}
>
  {#if $dataInitialized}
    {#if grouping}
      {#key grouping.id}
        <EditGroupForm
          bind:canSave
          {grouping}
          onSave={() => goto(route('analytics.accounts.groupings'), { replace: true })}
        />
      {/key}
    {:else}
      <GroupingNotFound />
    {/if}
  {/if}
</Layout>
