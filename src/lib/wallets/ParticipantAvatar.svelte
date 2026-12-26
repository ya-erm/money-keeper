<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import type { Participant } from '#lib/data/interfaces.js';
  import { avatarInitials, participantAvatarAppearance } from './participantAvatar';
  import { participantAvatarUrl } from './avatarImage';
  export let participant: Pick<Participant, 'id' | 'name' | 'avatarColor' | 'avatarIcon' | 'avatarId'>;
  export let size = 3;
  export let preview: string | undefined = undefined;
  let failed: string | undefined;
  $: photo = preview ?? participantAvatarUrl(participant.avatarId);
  $: initials = avatarInitials(participant.name);
  $: appearance = participantAvatarAppearance(participant);
  $: icon = typeof participant.avatarIcon === 'string' ? participant.avatarIcon.trim() : '';
</script>

<span
  class="avatar"
  style:--avatar-size={size + 'rem'}
  style:--avatar-background={appearance.background}
  style:--avatar-color={appearance.foreground}
  aria-hidden="true"
  data-testId="ParticipantAvatar"
  data-icon={icon || undefined}
  >{#if photo && failed !== photo}<img src={photo} alt="" on:error={() => (failed = photo)} />{:else if icon}<Icon
      name={icon}
      size={size / 2}
    />{:else if initials}{initials}{:else}<Icon name="mdi:account" size={size / 2} />{/if}</span
>

<style>
  .avatar {
    width: var(--avatar-size);
    height: var(--avatar-size);
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: var(--avatar-background);
    color: var(--avatar-color);
    font-size: calc(var(--avatar-size) * 0.37);
    font-weight: 500;
    overflow: hidden;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
