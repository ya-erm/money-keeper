<script lang="ts">
  import { onDestroy } from 'svelte';
  import { translate } from '#lib/translate/index.js';
  import { membersService } from '#lib/data/members.js';
  import type { Participant } from '#lib/data/interfaces.js';
  import AvatarPicker from './AvatarPicker.svelte';
  import ParticipantAvatar from './ParticipantAvatar.svelte';
  import { normalizeAvatarColor } from './participantAvatar';
  import { uploadAvatarImage } from './avatarImage';

  export let draft: Pick<Participant, 'id' | 'name' | 'avatarId' | 'avatarIcon' | 'avatarColor'>;
  export let busy: boolean;
  let iconSelecting = false;
  let pendingPhoto: Blob | undefined;
  let photoPreview: string | undefined;
  function apply(next: typeof draft, photo?: Blob) {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    draft = next;
    pendingPhoto = photo;
    photoPreview = photo ? URL.createObjectURL(photo) : undefined;
    iconSelecting = false;
  }
  onDestroy(() => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  });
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
{#if iconSelecting}
  <AvatarPicker initial={draft} photo={pendingPhoto} onApply={apply} onClose={() => (iconSelecting = false)} />
{/if}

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
</style>
