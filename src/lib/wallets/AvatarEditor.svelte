<script lang="ts">
  import { onDestroy } from 'svelte';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import Button from '@ya-erm/svelte-ui/Button';
  import Input from '@ya-erm/svelte-ui/Input';
  import { translate } from '#lib/translate/index.js';
  import { membersService } from '#lib/data/members.js';
  import type { Participant } from '#lib/data/interfaces.js';
  import ParticipantAvatar from './ParticipantAvatar.svelte';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import CategoryIcons from '../../routes/categories/CategoryIcons.svelte';
  import { normalizeAvatarColor, participantAvatarAppearance, participantIcons } from './participantAvatar';
  import { prepareAvatarImage, uploadAvatarImage } from './avatarImage';
  import ListSelectItem from '#lib/ui/list/ListSelectItem.svelte';
  import GridCircleItem from '#lib/ui/GridCircleItem.svelte';

  export let draft: Pick<Participant, 'id' | 'name' | 'avatarId' | 'avatarIcon' | 'avatarColor'>;
  export let busy: boolean;
  export let readingPhoto = false;
  let iconSelecting = false;
  let colorSelecting = false;
  let photoInput: HTMLInputElement;
  let pendingPhoto: Blob | undefined;
  let photoPreview: string | undefined;

  let destroyed = false;
  onDestroy(() => {
    destroyed = true;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  });
  function clearPhoto() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    pendingPhoto = undefined;
    photoPreview = undefined;
    draft = { ...draft, avatarId: undefined };
  }
  async function choosePhoto() {
    const file = photoInput.files?.[0];
    photoInput.value = '';
    if (!file || busy || readingPhoto) return;
    readingPhoto = true;
    try {
      const image = await prepareAvatarImage(file);
      if (destroyed) return;
      clearPhoto();
      pendingPhoto = image;
      photoPreview = URL.createObjectURL(image);
      iconSelecting = false;
    } catch {
      showErrorToast($translate('wallets.avatar_invalid_image'));
    } finally {
      readingPhoto = false;
    }
  }
  $: appearance = participantAvatarAppearance(draft);

  export async function saveAvatar() {
    if (pendingPhoto) {
      const owner = membersService.getSelectedMember().uuid;
      if (membersService.isGuest) throw new Error('sign_in');
      const avatarId = await uploadAvatarImage(pendingPhoto, owner);
      draft = { ...draft, avatarId };
      pendingPhoto = undefined;
    }

    return {
      avatarId: draft.avatarId,
      avatarColor: normalizeAvatarColor(draft.avatarColor),
      avatarIcon: draft.avatarIcon?.trim() || undefined,
    };
  }
</script>

<div class="avatar-preview">
  <button
    type="button"
    class="avatar-button"
    disabled={busy}
    aria-label={$translate('wallets.avatar_select')}
    data-testId="ParticipantIconButton"
    on:click={() => (iconSelecting = true)}
  >
    <ParticipantAvatar participant={draft} preview={photoPreview} />
    <span>{$translate('wallets.avatar_select')}</span>
  </button>
</div>
<slot />
<ListSelectItem
  icon="mdi:palette-outline"
  title={$translate('wallets.avatar_color')}
  value={draft.avatarColor === 'transparent'
    ? $translate('wallets.avatar_transparent')
    : (draft.avatarColor ?? $translate('wallets.avatar_auto_color'))}
  onClick={() => {
    if (!busy && !readingPhoto) colorSelecting = true;
  }}
/>
{#if iconSelecting}<SubScreen
    visible
    title={$translate('wallets.avatar_select')}
    onBack={() => (iconSelecting = false)}
    testId="ParticipantIconPicker"
  >
    <div class="p-1">
      <input
        type="file"
        accept="image/*"
        bind:this={photoInput}
        on:change={choosePhoto}
        hidden
        data-testId="ParticipantPhotoInput"
      />
      <Button
        disabled={readingPhoto}
        text={$translate(readingPhoto ? 'wallets.avatar_processing' : 'wallets.avatar_upload')}
        onClick={() => photoInput.click()}
      />
      <p class="photo-hint">{$translate('wallets.avatar_photo_hint')}</p>
    </div>
    <CategoryIcons
      icon={draft.avatarId || pendingPhoto ? null : (draft.avatarIcon ?? null)}
      icons={participantIcons}
      allowEmpty
      selectionEnabled={!draft.avatarId && !pendingPhoto}
      onSelect={(value) => {
        if (readingPhoto) return;
        clearPhoto();
        draft = { ...draft, avatarIcon: value?.trim() || undefined };
        iconSelecting = false;
      }}
    />
  </SubScreen>{/if}
{#if colorSelecting}<SubScreen
    visible
    title={$translate('wallets.avatar_color')}
    onBack={() => (colorSelecting = false)}
    testId="ParticipantColorPicker"
  >
    <div class="p-1 flex-col gap-1 items-center">
      <GridCircleItem
        icon="mdi:palette-outline"
        text={$translate('wallets.avatar_auto_color')}
        selected={!draft.avatarColor}
        testId="ParticipantAutomaticColor"
        onClick={() => {
          draft = { ...draft, avatarColor: undefined };
          colorSelecting = false;
        }}
      />
      <GridCircleItem
        icon="mdi:circle-off-outline"
        text={$translate('wallets.avatar_transparent')}
        selected={draft.avatarColor === 'transparent'}
        testId="AvatarTransparent"
        onClick={() => {
          draft = { ...draft, avatarColor: 'transparent' };
          colorSelecting = false;
        }}
      />
      <Input
        label={$translate('wallets.avatar_custom_color')}
        type="color"
        name="participant-avatar-color"
        value={appearance.background === 'transparent' ? '#ffffff' : appearance.background}
        onChange={(value) => (draft = { ...draft, avatarColor: value })}
      />
      <Button text={$translate('common.continue')} onClick={() => (colorSelecting = false)} />
    </div>
  </SubScreen>{/if}

<style>
  .avatar-preview {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0.5rem;
  }
  .avatar-button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem;
    border: 0;
    background: transparent;
    color: var(--active-color);
    font: inherit;
    cursor: pointer;
  }
  .photo-hint {
    color: var(--secondary-text-color);
    font-size: 0.85rem;
  }
</style>
