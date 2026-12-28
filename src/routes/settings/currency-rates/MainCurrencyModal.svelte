<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import Modal from '@ya-erm/svelte-ui/Modal';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import CurrencyField from '#lib/currencies/CurrencyField.svelte';
  import { membersService } from '#lib/data/index.js';
  import { translate } from '#lib/translate/index.js';
  import { participantsService, selectedParticipantStore } from '#lib/data/participants.js';

  export let opened: boolean;
  const participant = $selectedParticipantStore;
  let currency = participant?.currency ?? membersService.selectedMemberSettings?.currency ?? '';
  let saving = false;

  async function save() {
    if (saving) return;
    saving = true;
    try {
      if (participant) {
        const current = participantsService.getById(participant.id);
        if (!current) throw new Error('Participant is no longer available');
        await participantsService.save({ ...current, currency });
      } else {
        await membersService.updateCurrency(currency || null);
      }
      opened = false;
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      saving = false;
    }
  }
</script>

<Modal id="main-currency-modal" header={$translate('currency_rates.default_currency')} bind:opened width={20}>
  <form class="flex-col gap-1" data-testId="MainCurrencyForm" on:submit|preventDefault={save}>
    {#if participant}<p class="participant" data-testId="MainCurrencyParticipant">{participant.name}</p>{/if}
    <CurrencyField
      name="currency"
      label={$translate('accounts.currency')}
      bind:value={currency}
      clearable
      disabled={saving}
    />
    <div class="grid-col-2 gap-1">
      <Button text={$translate('common.cancel')} color="secondary" onClick={() => (opened = false)} disabled={saving} />
      <Button text={$translate('common.save')} color="primary" type="submit" disabled={saving} />
    </div>
  </form>
</Modal>

<style>
  :global(dialog[aria-labelledby='main-currency-modal.header']:focus) {
    outline: none;
  }
  .participant {
    margin: 0;
    color: var(--secondary-text-color);
    font-size: 0.9rem;
  }
</style>
