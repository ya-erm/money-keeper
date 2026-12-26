<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  export let personal = false;
  export let name: string | undefined;
</script>

<span class="owner" data-testId="WalletOwner" data-kind={personal ? 'personal' : 'shared'}>
  <span class="owner-icon" aria-hidden="true"
    ><Icon name={personal ? 'mdi:account-outline' : 'ion:people-outline'} size={0.9} /></span
  >
  <span class="name">{name ?? '…'}</span>
</span>

<style>
  .owner {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    max-width: 100%;
    min-width: 0;
    vertical-align: middle;
  }
  .owner-icon {
    transform: translateY(-2px);
    display: inline-flex;
    flex-shrink: 0;
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
