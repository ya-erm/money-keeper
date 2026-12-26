<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { accountsStore, membersService, participantsService, selectedParticipantStore } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { resolveGrouping, validGroupColor, type AutomaticModeId } from './model';

  export let mode: AutomaticModeId | null;
  export let colors: Record<string, string>;
  export let onBack: () => void;
  export let onSelect: (id: string) => Promise<void>;

  let changes: Record<string, string | null> = {};
  let saving = false;
  $: grouping = mode ? resolveGrouping(mode, [], $accountsStore, $translate) : null;

  function cancel() {
    changes = {};
    onBack();
  }

  async function save() {
    if (!mode || saving) return;
    saving = true;
    try {
      if (Object.keys(changes).length) {
        const automaticGroupColors = { ...colors };
        for (const [id, color] of Object.entries(changes)) {
          if (color === null) delete automaticGroupColors[id];
          else automaticGroupColors[id] = color;
        }
        if ($selectedParticipantStore) await participantsService.updatePreferences({ automaticGroupColors });
        else await membersService.updateSettings({ automaticGroupColors });
      }
      await onSelect(mode);
    } catch {
      showErrorToast($translate('common.save_changes_failure'));
    } finally {
      saving = false;
    }
  }
</script>

<SubScreen
  visible={!!mode}
  title={$translate('analytics.groupings.colors')}
  onBack={cancel}
  rightSlot={Button}
  rightSlotProps={{ text: $translate('common.done'), appearance: 'transparent', onClick: save, disabled: saving }}
  testId="GroupingColorEditor"
>
  {#if grouping}
    <div class="editor flex-col gap-1">
      <h2>{grouping.name}</h2>
      <div class="colors">
        {#each grouping.groups ?? [] as group (group.id)}
          {@const custom = group.id in changes ? changes[group.id] : validGroupColor(colors[group.id])}
          <div class="row">
            <label>
              <span class="swatch" style:background={custom ?? group.color}></span>
              <span class="text-ellipsis">{group.name}</span>
              <input
                type="color"
                aria-label={`${$translate('analytics.groupings.groups.color')} ${group.name}`}
                value={custom ?? group.color}
                on:input={(event) => (changes[group.id] = event.currentTarget.value)}
              />
            </label>
            {#if custom}
              <button
                type="button"
                aria-label={`${$translate('common.reset')} · ${group.name}`}
                on:click={() => (changes[group.id] = null)}
              >
                {$translate('common.reset')}
              </button>
            {/if}
          </div>
        {/each}
      </div>
      <Button text={$translate('common.save')} onClick={save} disabled={saving} />
    </div>
  {/if}
</SubScreen>

<style>
  .editor {
    padding: 1rem;
    padding-bottom: max(1rem, env(safe-area-inset-bottom));
  }
  h2 {
    margin: 0;
    font-size: 1rem;
  }
  .colors {
    padding: 0 1rem;
    border-radius: 0.875rem;
    background: var(--header-background-color);
  }
  .row,
  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .row + .row {
    border-top: 1px solid var(--border-color);
  }
  label {
    flex: 1;
    min-width: 0;
    min-height: 3.25rem;
    position: relative;
  }
  .swatch {
    width: 1.65rem;
    height: 1.65rem;
    border-radius: 50%;
    flex: none;
    border: 1px solid var(--border-color);
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
  }
  label:has(input:focus-visible) .swatch {
    outline: 2px solid var(--active-color);
    outline-offset: 2px;
  }
  button {
    min-height: 44px;
    color: var(--active-color);
    background: none;
    border: 0;
    padding: 0;
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }
</style>
