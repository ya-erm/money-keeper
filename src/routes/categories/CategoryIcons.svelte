<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import GridCircleItem from '#lib/ui/GridCircleItem.svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';
  import Input from '@ya-erm/svelte-ui/Input';
  import MultiSwitch from '@ya-erm/svelte-ui/MultiSwitch';

  import { translate } from '#lib/translate/index.js';

  import { categoryIcons } from './icons';

  export let icon: string | null = null;
  export let onSelect: (icon: string | null) => void;

  export let icons: string[] = Object.values(categoryIcons).flat();
  export let initials: string | undefined = undefined;
  export let selectionEnabled = true;
  export let fallbackIcon = 'mdi:folder-outline';
  export let manualLabel: string | undefined = undefined;

  const tabs = [
    { id: 'recommended', title: $translate('icons.recommended') },
    { id: 'custom', title: $translate('icons.custom') },
  ];

  let selectedTab = !icon || icons.includes(icon) ? tabs[0] : tabs[1];
</script>

<div class="p-1 flex-col gap-1 items-center">
  <MultiSwitch options={tabs} selected={selectedTab} onChange={(value) => (selectedTab = value)} />
  {#if selectedTab.id === 'recommended'}
    <div class="w-full grid">
      {#if initials !== undefined}<GridCircleItem
          icon="mdi:cancel"
          dataId="none"
          testId="IconChoice"
          label={$translate('icons.none')}
          onClick={() => onSelect(null)}
          selected={selectionEnabled && !icon}>{initials}</GridCircleItem
        >{/if}
      {#each icons as item (item)}
        <GridCircleItem
          icon={item}
          dataId={item}
          label={item}
          testId="IconChoice"
          text=""
          onClick={() => onSelect(item)}
          selected={selectionEnabled && item === icon}
        />
      {/each}
    </div>
  {/if}
  {#if selectedTab.id === 'custom'}
    <div class="w-full flex-col gap-1">
      <div class="w-full flex gap-1 items-center">
        <Input name="icon" label={manualLabel} bind:value={icon} placeholder={fallbackIcon}>
          <a
            slot="end"
            href="https://icon-sets.iconify.design/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={$translate('icons.browse_iconify')}
          >
            <Icon name="mdi:open-in-new" padding={0.5} />
          </a>
        </Input>
        <div class="flex-col gap-0.5" role="img" aria-label={$translate('icons.preview')}>
          <GridCircleItem icon={icon?.trim() || fallbackIcon} />
        </div>
      </div>
      <Button onClick={() => onSelect(icon)}>{$translate('common.continue')}</Button>
      <slot name="custom-help" />
    </div>
  {/if}
</div>

<style>
  .grid {
    display: grid;
    justify-content: center;
    grid-template-columns: repeat(auto-fit, minmax(64px, 1fr));
    gap: 0.5rem;
  }
</style>
