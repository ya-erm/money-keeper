<script lang="ts">
  import { route } from '#lib/routes.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
</script>

<span class="flex">
  <HeaderBackButton href={route('analytics')} title={$translate('analytics.title')} />
</span>

<style>
  span {
    padding-inline-end: 0.625rem;
  }
</style>
