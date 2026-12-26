import { derived } from 'svelte/store';
import type { VirtualWallet } from '#lib/data/interfaces.js';
import { activeParticipantsStore, participantHistoryStore } from '#lib/data/participants.js';
import { translate } from '#lib/translate/index.js';

/** Use the same visible ownership label for wallet cards, selectors and search. */
export const walletOwnerName = derived(
  [activeParticipantsStore, participantHistoryStore, translate],
  ([active, history, t]) => {
    const names = new Map(history.map((person) => [person.id, person.name]));
    return (wallet: VirtualWallet) => {
      if (!active.length || !wallet.id) return '';
      return wallet.participantId ? (names.get(wallet.participantId) ?? '…') : t('wallets.shared');
    };
  },
);
