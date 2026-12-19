<script lang="ts">
  import { translate } from '#lib/translate/index.js';

  import ListSelectItem from './ListSelectItem.svelte';

  export let title: string;
  export let icon: string | null = null;
  export let href: string;
  export let value: string | number = '';
</script>

<ListSelectItem
  {icon}
  {title}
  value={typeof value === 'number' ? $translate('common.count', { values: { count: value } }) : value}
  {href}
/>
