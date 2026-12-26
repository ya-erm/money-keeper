<script lang="ts">
  import { onDestroy } from 'svelte';
  import Button from '@ya-erm/svelte-ui/Button';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { translate } from '#lib/translate/index.js';
  import type { Participant } from '#lib/data/interfaces.js';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import CategoryIcons from '../../routes/categories/CategoryIcons.svelte';
  import ParticipantAvatar from './ParticipantAvatar.svelte';
  import AvatarCrop from './AvatarCrop.svelte';
  import { decodeAvatarImage } from './avatarImage';
  import { avatarInitials, participantIcons, participantAvatarAppearance } from './participantAvatar';
  export let initial: Pick<Participant, 'id' | 'name' | 'avatarIcon' | 'avatarId' | 'avatarColor'>;
  export let photo: Blob | undefined;
  export let onApply: (next: typeof initial, photo?: Blob) => void;
  export let onClose: () => void;
  let draft = { ...initial };
  let preview = photo ? URL.createObjectURL(photo) : undefined;
  let input: HTMLInputElement;
  let image: HTMLImageElement | undefined;
  let reading = false;
  let destroyed = false;
  onDestroy(() => {
    destroyed = true;
    if (preview) URL.revokeObjectURL(preview);
  });
  async function choose() {
    const file = input.files?.[0];
    input.value = '';
    if (!file || reading) return;
    reading = true;
    try {
      image = await decodeAvatarImage(file);
    } catch {
      if (!destroyed) showErrorToast($translate('wallets.avatar_invalid_image'));
    } finally {
      reading = false;
    }
  }
  function setPhoto(value?: Blob) {
    if (preview) URL.revokeObjectURL(preview);
    photo = value;
    preview = value ? URL.createObjectURL(value) : undefined;
    draft.avatarId = undefined;
    image = undefined;
  }
  $: background = participantAvatarAppearance(draft).background;
</script>

<SubScreen visible title={$translate('wallets.avatar_select')} onBack={onClose} testId="ParticipantIconPicker">
  <div class="picker">
    <div class="p-1 flex-col items-center gap-1">
      <ParticipantAvatar participant={draft} {preview} size={5} />
      <input
        type="file"
        accept="image/*"
        bind:this={input}
        on:change={choose}
        hidden
        data-testId="ParticipantPhotoInput"
      />
      <Button
        disabled={reading}
        text={$translate(reading ? 'wallets.avatar_processing' : 'wallets.avatar_upload')}
        onClick={() => input.click()}
      />
      <div class="colors">
        <label
          >{$translate('wallets.avatar_color')}<input
            type="color"
            name="participant-avatar-color"
            value={background === 'transparent' ? '#ffffff' : background}
            on:input={(e) => (draft.avatarColor = e.currentTarget.value)}
          /></label
        >
        <div class="options">
          <button
            type="button"
            aria-pressed={!draft.avatarColor}
            data-testId="ParticipantAutomaticColor"
            on:click={() => (draft.avatarColor = undefined)}>{$translate('wallets.avatar_auto_color')}</button
          >
          <button
            type="button"
            aria-pressed={draft.avatarColor === 'transparent'}
            data-testId="AvatarTransparent"
            on:click={() => (draft.avatarColor = 'transparent')}>{$translate('wallets.avatar_transparent')}</button
          >
        </div>
      </div>
    </div>
    <CategoryIcons
      icon={draft.avatarId || photo ? null : (draft.avatarIcon ?? null)}
      icons={participantIcons}
      initials={avatarInitials(draft.name)}
      selectionEnabled={!draft.avatarId && !photo}
      onSelect={(value) => {
        setPhoto();
        draft.avatarIcon = value?.trim() || undefined;
      }}
    />
    <div class="p-1 flex-col">
      <Button
        testId="ApplyAvatar"
        disabled={reading}
        text={$translate('common.done')}
        onClick={() => onApply(draft, photo)}
      />
    </div>
  </div>
</SubScreen>
{#if image}<AvatarCrop {image} {background} onClose={() => (image = undefined)} onApply={setPhoto} />{/if}

<style>
  .picker {
    max-width: 32rem;
    margin: auto;
  }
  .colors {
    width: 100%;
  }
  label,
  .options {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  input::-webkit-color-swatch-wrapper {
    padding: 0.2rem;
  }
  input::-webkit-color-swatch {
    border-radius: 50%;
    border: 1px solid var(--border-color);
  }
  input::-moz-color-swatch {
    border-radius: 50%;
    border: 1px solid var(--border-color);
  }
  input[type='color'] {
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }
  button {
    color: var(--active-color);
    background: none;
    border: 1px solid var(--border-color);
    border-radius: 0.7rem;
    min-height: 2.5rem;
    flex: 1;
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    border-color: var(--active-color);
    background: var(--header-background-color);
  }
  .options {
    margin-top: 0.5rem;
  }
</style>
