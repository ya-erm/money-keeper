<script lang="ts">
  import { route } from '#lib/routes.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderButton from '#lib/ui/layout/HeaderButton.svelte';
  export let onClick: (() => void) | null = null;
</script>

<HeaderButton
  icon="mdi:plus"
  {onClick}
  href={onClick ? null : route('analytics.accounts.groupings.edit')}
  label={$translate('analytics.groupings.create_grouping')}
/>
