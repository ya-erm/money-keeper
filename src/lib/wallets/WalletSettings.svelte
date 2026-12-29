<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { SvelteURLSearchParams } from 'svelte/reactivity';
  import { page } from '#lib/page.js';
  import { accountsStore, categoriesStore, operationsStore } from '#lib/data/index.js';
  import { accountsService } from '#lib/data/accounts.js';
  import { selectedParticipantStore } from '#lib/data/participants.js';
  import { membersService, memberSettingsStore } from '#lib/data/members.js';
  import MultiSwitch from '@ya-erm/svelte-ui/MultiSwitch';
  import { settingsService, settingsStore, startSection } from '#lib/data/settings.js';
  import { walletsStore, walletTransfersStore } from '#lib/data/wallets.js';
  import {
    SYSTEM_CATEGORY_TRANSFER_IN,
    SYSTEM_CATEGORY_TRANSFER_OUT,
    SYSTEM_CATEGORY_DEBT_IN,
    SYSTEM_CATEGORY_DEBT_OUT,
  } from '#lib/data/categories.js';
  import { translate } from '#lib/translate/index.js';
  import Settings from '../../routes/settings/Settings.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { walletOverviewStore } from './overview.js';
  import WalletOverviewCard from './WalletOverviewCard.svelte';
  import { orderedItems, walletCurrencies, walletBalance, walletEntries } from '#lib/wallets/calculations.js';

  let busy = false;
  $: participant = $selectedParticipantStore;
  $: sections = [
    { id: 'accounts', title: $translate('accounts.title') },
    { id: 'wallets', title: $translate('wallets.title') },
  ];
  $: selectedSection = startSection($settingsStore, !!participant);
  $: allAccounts = [...$accountsStore, ...accountsService.deletedItems];
  $: allCategories = [
    ...$categoriesStore,
    SYSTEM_CATEGORY_TRANSFER_IN,
    SYSTEM_CATEGORY_TRANSFER_OUT,
    SYSTEM_CATEGORY_DEBT_IN,
    SYSTEM_CATEGORY_DEBT_OUT,
  ];
  $: ordered = orderedItems($walletsStore, participant?.walletsOrder);
  $: walletId = $page.url.searchParams.get('wallet');
  $: currentWallet = $walletsStore.find((wallet) => wallet.id === walletId);
  $: entriesByWallet = new Map(
    $walletsStore.map((wallet) => [
      wallet.id,
      walletEntries(wallet, $operationsStore, allCategories, allAccounts, $walletTransfersStore),
    ]),
  );
  $: currencySet = walletCurrencies(allAccounts, $walletTransfersStore).sort();
  $: currencies = currencySet.length ? currencySet : ['RSD'];

  function balance(id: string, currency: string, source = entriesByWallet) {
    return walletBalance(source.get(id) ?? [], currency);
  }
  async function run(work: () => Promise<void>) {
    if (busy) return;
    busy = true;
    try {
      await work();
    } catch {
      showErrorToast($translate('wallets.save_failed'));
    } finally {
      busy = false;
    }
  }
  onMount(() => {
    if ($page.url.searchParams.get('action') === 'create')
      void goto('/wallets/create?from=settings', { replace: true });
    if ($page.url.searchParams.get('action') === 'edit')
      void goto(`/wallets/edit?id=${encodeURIComponent($page.url.searchParams.get('id') ?? '')}&from=settings`, {
        replace: true,
      });
    if ($page.url.searchParams.get('action') === 'transfer') {
      const params = new SvelteURLSearchParams($page.url.searchParams.toString());
      params.delete('action');
      void goto(`/wallets/transfer?${params}`, { replace: true });
    }
  });
</script>

<Layout
  section={Settings}
  sectionTitle={$translate('settings.title')}
  title={$translate('wallets.setup')}
  leftSlot={HeaderBackButton}
>
  <div class="wallet-page" data-testId="WalletsPage">
    <div class="wallet-toggle">
      {#if !currentWallet}
        <label class="visibility"
          ><input
            type="checkbox"
            data-testId="EnableWallets"
            aria-describedby="wallets-budget-hint"
            checked={$memberSettingsStore?.walletsEnabled ?? false}
            disabled={busy}
            on:change={(event) => {
              const enabled = event.currentTarget.checked;
              void run(() => membersService.updateWalletsEnabled(enabled));
            }}
          />{$translate('wallets.enable')}</label
        >
      {/if}

      <p class="hint" id="wallets-budget-hint">{$translate('wallets.budget_hint')}</p>
      {#if $memberSettingsStore?.walletsEnabled}
        <label class="visibility">
          <input
            type="checkbox"
            checked={$settingsStore.showOperationWalletColors}
            disabled={busy}
            on:change={(event) => {
              const showOperationWalletColors = event.currentTarget.checked;
              void run(() => settingsService.updateSettings({ showOperationWalletColors }));
            }}
          />{$translate('wallets.show_operation_colors')}
        </label>
        <div class="start-section">
          <span>{$translate('wallets.start_section')}</span>
          <MultiSwitch
            options={sections}
            disabled={busy}
            sameSize
            selected={sections.find((section) => section.id === selectedSection)}
            ariaLabel={$translate('wallets.start_section')}
            testId="StartSection"
            onChange={({ id }) => {
              const owner = $settingsStore.selectedMember ?? 'guest';
              void run(() =>
                settingsService.updateSettings({
                  startSections: {
                    ...$settingsStore.startSections,
                    [owner]: id === 'wallets' ? 'wallets' : 'accounts',
                  },
                }),
              );
            }}
          />
        </div>
      {/if}
    </div>
    <div class="section-heading">
      <h2>{$translate('wallets.title')}</h2>
      <a class="create-wallet" href="/wallets/create?from=settings">{$translate('wallets.new')}</a>
    </div>
    {#if !$walletsStore.length}<p>{$translate('wallets.empty')}</p>{/if}
    <div class="wallet-grid card-gap" data-testId="ActiveWallets">
      {#each ordered.filter((wallet) => !wallet.archived) as wallet (wallet.id)}
        <WalletOverviewCard
          {wallet}
          balances={currencies.map((currency) => ({ currency, amount: balance(wallet.id, currency) }))}
        />
      {/each}
      <WalletOverviewCard
        unallocated
        wallet={{ id: '', name: $translate('wallets.unallocated') }}
        balances={$walletOverviewStore.get('') ?? []}
      />
    </div>
    {#if ordered.some((wallet) => wallet.archived)}<details data-testId="ArchivedWallets">
        <summary>{$translate('wallets.archived')}</summary>
        <div class="wallet-grid card-gap">
          {#each ordered.filter((wallet) => wallet.archived) as wallet (wallet.id)}
            <WalletOverviewCard
              {wallet}
              balances={currencies.map((currency) => ({ currency, amount: balance(wallet.id, currency) }))}
            />
          {/each}
        </div>
      </details>{/if}
  </div>
</Layout>

<style>
  .wallet-page {
    padding: 1rem;
    max-width: 48rem;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  h2 {
    font-size: 1.15rem;
    font-weight: 500;
    margin: 0;
  }

  p {
    margin: 0;
  }

  input {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: 2.75rem;
    padding: 0.6rem;
    border: 1px solid var(--border-color);
    border-radius: 0.65rem;
    background: var(--background-color);
    color: var(--primary-text-color);
    font-size: 1rem;
  }

  .hint {
    color: var(--secondary-text-color);
    font-size: 0.8rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .wallet-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (max-width: 767px) {
    .wallet-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .wallet-toggle {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .start-section :global(.multi-switch) {
    width: 100%;
  }
  .start-section {
    display: grid;
    gap: 0.375rem;
    margin-top: 0.5rem;
  }
  .visibility {
    min-height: 1.5rem;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
    overflow-wrap: anywhere;
  }
  .visibility input {
    width: 1.2rem;
    height: 1.2rem;
    min-height: 1.2rem;
    padding: 0;
    margin: 0;
    flex-shrink: 0;
  }
  .create-wallet {
    padding: 0.6rem 0.8rem;
    border-radius: 0.75rem;
    color: var(--background-color);
    background: var(--active-color);
    text-decoration: none;
  }
  summary {
    cursor: pointer;
    padding: 0.75rem 0;
  }
</style>
