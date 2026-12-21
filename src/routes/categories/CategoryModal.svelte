<script lang="ts">
  import { page } from '#lib/page.js';
  import { v4 as uuid } from 'uuid';

  import Button from '@ya-erm/svelte-ui/Button';
  import Input from '@ya-erm/svelte-ui/Input';
  import MultiSwitch from '@ya-erm/svelte-ui/MultiSwitch';

  import type { Category, CategoryType } from '#lib/data/interfaces.js';
  import { categoriesStore } from '#lib/data/index.js';
  import { automaticCategoryColor, categoryColor, categoryIconColors, categoryPalette } from '#lib/categoryColor.js';
  import { translate } from '#lib/translate/index.js';
  import GridCircleItem from '#lib/ui/GridCircleItem.svelte';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import Modal from '#lib/ui/Modal.svelte';
  import { deleteSearchParam, getSearchParam, setSearchParam } from '#lib/utils/index.js';

  import CategoryIcons from './CategoryIcons.svelte';
  import { categoryDataList, type CategorySuggestionMessage } from './datalist';

  export let opened: boolean;
  export let category: Category | null = null;
  export let categoryType: CategoryType = category?.type ?? 'OUT';

  export let onSave: (category: Category) => void | Promise<void>;
  export let onDelete: ((category: Category) => void | Promise<void>) | null = null;

  let name = category?.name ?? '';
  let icon = category?.icon ?? null;
  let color = categoryColor(category?.color);
  $: automatic = automaticCategoryColor($categoriesStore, category?.id);
  $: previewColor = color ?? automatic;

  let suggestedIcon: string | null = null;
  const suggestions = Object.keys(categoryDataList).sort() as CategorySuggestionMessage[];

  const handleNameChanged = (value: string) => {
    const suggestionId = suggestions.find((message) => $translate(message) === value);
    if (suggestionId) {
      suggestedIcon = categoryDataList[suggestionId];
    }
  };

  const handleSave = async () => {
    await onSave({
      ...category,
      id: category?.id ?? uuid(),
      type: categoryType,
      name,
      icon: icon ?? suggestedIcon ?? null,
      color,
    });
    opened = false;
  };

  const handleDelete = async () => {
    if (!category) return;
    await onDelete?.(category);
    opened = false;
  };

  const options = [
    { id: 'IN', title: $translate('categories.incoming') },
    { id: 'OUT', title: $translate('categories.outgoing') },
  ];
  const selectedOption = options.find(({ id }) => id == categoryType);
  const handleChangeType = ({ id }: { id: string }) => {
    categoryType = id as CategoryType;
  };

  $: iconSelecting = getSearchParam($page, 'iconSelecting') === 'true';

  const openIconSelecting = async () => {
    await setSearchParam($page, 'iconSelecting', 'true', {
      replace: false,
      state: { ...$page.state, categoryIconPicker: true },
    });
  };
  const closeIconSelecting = () => {
    // This routed screen owns one history entry. Direct links have no parent entry to return to.
    if ($page.state.categoryIconPicker) history.back();
    else void deleteSearchParam($page, 'iconSelecting');
  };
</script>

<Modal width={20} header={category?.name ?? $translate('categories.new_category')} bind:opened>
  <form data-testId="CategoryForm" class="flex-col gap-1 items-center" on:submit|preventDefault={handleSave}>
    <MultiSwitch {options} selected={selectedOption} onChange={handleChangeType} />

    <div class="w-full flex gap-1 items-center">
      <div class="flex-col gap-0.5">
        <GridCircleItem
          icon={icon || suggestedIcon || 'mdi:folder-outline'}
          {...categoryIconColors(previewColor)}
          label={$translate('icons.select_icon')}
          onClick={openIconSelecting}
        />
      </div>
      <Input
        label={$translate('categories.name')}
        list="categories"
        bind:value={name}
        onChange={handleNameChanged}
        required
        v2
      />
      <datalist id="categories">
        {#each suggestions as option (option)}
          <option value={$translate(option)}></option>
        {/each}
      </datalist>
    </div>
    <div class="w-full">
      <div class="color-heading">
        <span>{$translate('categories.color')}</span>
        <button type="button" class="auto" aria-pressed={!color} on:click={() => (color = undefined)}>
          {$translate('categories.auto_color')}
        </button>
      </div>
      <div class="colors" role="group" aria-label={$translate('categories.color')}>
        {#each [...categoryPalette, '#637385'] as swatch (swatch)}
          <button
            type="button"
            class="swatch"
            aria-label={swatch}
            aria-pressed={color === swatch}
            style:--swatch={swatch}
            on:click={() => (color = swatch)}
          ></button>
        {/each}
        <label class="picker">
          <input
            type="color"
            name="category-color"
            aria-label={$translate('accounts.select_color')}
            value={previewColor}
            on:input={(event) => (color = event.currentTarget.value)}
          />
        </label>
      </div>
    </div>
    <div class="w-full grid-col-2 gap-1">
      {#if !!category && onDelete}
        <Button color="danger" text={$translate('common.delete')} onClick={handleDelete} />
      {:else}
        <Button color="secondary" text={$translate('common.cancel')} onClick={() => (opened = false)} />
      {/if}
      <Button text={$translate('common.save')} type="submit" />
    </div>
  </form>

  <SubScreen
    manageHistory={false}
    visible={iconSelecting}
    title={$translate('icons.select_icon')}
    onBack={closeIconSelecting}
  >
    <CategoryIcons
      icon={icon ?? null}
      onSelect={(value) => {
        void closeIconSelecting();
        icon = value;
      }}
    />
  </SubScreen>
</Modal>

<style>
  .color-heading {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .auto,
  .swatch {
    font: inherit;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .auto {
    padding: 0.5rem 0 0.5rem 0.5rem;
    color: var(--active-color);
    font-size: 0.9rem;
  }
  .auto[aria-pressed='true']::before {
    content: '✓ ';
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .swatch,
  .picker {
    position: relative;
    display: grid;
    place-items: center;
    padding: 0;
    height: 2.75rem;
  }
  .swatch::before,
  .picker::before {
    content: '';
    width: 1.85rem;
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--swatch);
  }
  .swatch[aria-pressed='true']::before {
    outline: 2px solid var(--swatch);
    outline-offset: 2px;
  }
  .picker::before {
    background: conic-gradient(#ff5353, #ffcd41, #5bdc82, #42cbff, #7254e6, #f451bf, #ff5353);
  }
  .picker input {
    position: absolute;
    inset: 0;
    opacity: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
  }
  .picker:focus-within {
    outline: 2px solid var(--active-color);
  }
</style>
