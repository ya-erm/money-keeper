<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { categoriesStore, memberSettingsStore, settingsService, settingsStore } from '#lib/data/index.js';
  import { walletsStore } from '#lib/data/wallets.js';
  import { getWalletColor } from '#lib/wallets/color.js';
  import { unallocatedWalletColor } from '#lib/wallets/distribution.js';
  import OperationWalletRing from '#lib/wallets/OperationWalletRing.svelte';
  import { categoryIconColorsStore } from '#lib/categoryAppearance.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import Settings from '../Settings.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import ListGroup from '#lib/ui/list/ListGroup.svelte';
  import ListSwitchItem from '#lib/ui/list/ListSwitchItem.svelte';
  import { handleError } from '#lib/utils/index.js';

  $: preview = $categoriesStore.filter((item) => item.type === 'OUT').slice(0, 4);
  $: walletColors = [...new Set($walletsStore.filter((wallet) => !wallet.archived).map(getWalletColor))];
  $: first = walletColors[0] ?? '#247fc1';
  $: second = walletColors[1] ?? (walletColors.length ? unallocatedWalletColor : '#148059');
  $: third = walletColors[2] ?? second;
  $: examples = [
    [{ color: first, percent: 100 }],
    [
      { color: first, percent: 50 },
      { color: second, percent: 50 },
    ],
    [{ color: second, percent: 100 }],
    [
      { color: third, percent: 75 },
      { color: first, percent: 25 },
    ],
  ];
  const sampleIcons = ['mdi:cart-outline', 'mdi:home-outline', 'mdi:car', 'mdi:coffee-outline'];
</script>

<Layout
  section={Settings}
  sectionTitle={$translate('settings.title')}
  title={$translate('settings.appearance')}
  leftSlot={HeaderBackButton}
>
  <ListGroup title={$translate('icons.title')}>
    <ListSwitchItem
      icon="mdi:shape-outline"
      title={$translate('settings.category_colors')}
      checked={$settingsStore.showCategoryColors ?? false}
      onChange={(showCategoryColors) => settingsService.updateSettings({ showCategoryColors }).catch(handleError)}
    />
    {#if preview.length}
      <li class="preview" aria-hidden="true">
        {#each preview as category (category.id)}
          {@const colors = $categoryIconColorsStore?.get(category.id)}
          <span data-id={category.id} style:background-color={colors?.backgroundColor}>
            <Icon name={category.icon || 'mdi:folder-outline'} color={colors?.iconColor} size={1.5} />
          </span>
        {/each}
      </li>
    {/if}
    <span slot="description">{$translate('settings.category_colors_hint')}</span>
  </ListGroup>
  {#if $memberSettingsStore?.walletsEnabled}
    <ListGroup title={$translate('wallets.title')}>
      <ListSwitchItem
        icon="mdi:wallet-outline"
        title={$translate('wallets.show_operation_colors')}
        checked={$settingsStore.showOperationWalletColors ?? true}
        onChange={(showOperationWalletColors) =>
          settingsService.updateSettings({ showOperationWalletColors }).catch(handleError)}
      />
      <li class="preview" aria-hidden="true" data-testId="WalletOutlinePreview">
        {#each examples as segments, i (i)}
          {@const category = preview[i]}
          {@const colors = category && $categoryIconColorsStore?.get(category.id)}
          <span style:background-color={colors?.backgroundColor}>
            {#if $settingsStore.showOperationWalletColors ?? true}
              <OperationWalletRing {segments} />
            {/if}
            <Icon name={category?.icon || sampleIcons[i]} color={colors?.iconColor} size={1.5} />
          </span>
        {/each}
      </li>
    </ListGroup>
  {/if}
</Layout>

<style>
  .preview {
    display: flex;
    justify-content: space-evenly;
    padding: 1rem 0;
  }
  .preview > span {
    position: relative;
    display: grid;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px var(--border-color);
  }
</style>
