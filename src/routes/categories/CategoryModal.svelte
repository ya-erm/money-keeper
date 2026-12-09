<script lang="ts">
  import { page } from '#lib/page.js';
  import { v4 as uuid } from 'uuid';

  import Button from '@ya-erm/svelte-ui/Button';
  import Input from '@ya-erm/svelte-ui/Input';
  import MultiSwitch from '@ya-erm/svelte-ui/MultiSwitch';

  import type { Category, CategoryType } from '#lib/data/interfaces.js';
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
