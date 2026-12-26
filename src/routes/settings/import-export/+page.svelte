<script lang="ts">
  import ConfirmationActions from '#lib/ui/ConfirmationActions.svelte';
  import { participantHistoryStore } from '#lib/data/participants.js';
  import dayjs from 'dayjs';
  import { onMount } from 'svelte';

  import Button from '@ya-erm/svelte-ui/Button';
  import { showErrorToast, showInfoToast, showSuccessToast } from '@ya-erm/svelte-ui/toasts';

  import { isApiError } from '#lib/api/ApiError.js';

  import {
    accountTagsService,
    accountsService,
    categoriesService,
    currencyRatesService,
    groupingsService,
    journalService,
    mainService,
    membersService,
    operationTagsService,
    operationsService,
    operationsStore,
    repeatingsService,
    memberSettingsStore,
    debtContactsService,
    debtRecordsService,
    participantsService,
    walletsService,
    walletsStore,
    walletTransfersService,
    walletTransfersStore,
  } from '#lib/data/index.js';
  import type {
    Account,
    Category,
    CurrencyRate,
    DebtContact,
    DebtRecord,
    Grouping,
    KnownPlace,
    Repeating,
    Tag,
    Transaction,
    Participant,
    VirtualWallet,
    WalletTransfer,
  } from '#lib/data/interfaces.js';
  import type {
    CompactJournalRequestData,
    CompactJournalResponseData,
    JournalStatsResponseData,
  } from '#lib/server/api/v2/journal/index.js';
  import { translate } from '#lib/translate/index.js';
  import HeaderBackButton from '#lib/ui/layout/HeaderBackButton.svelte';
  import Settings from '../Settings.svelte';
  import Layout from '#lib/ui/layout/Layout.svelte';
  import Modal from '#lib/ui/Modal.svelte';
  import { Logger, deepEqual, groupByKey, keyTransactions, useFetch } from '#lib/utils/index.js';

  const logger = new Logger('Import/Export');

  let rawImport = '';
  let importFileInput: HTMLInputElement | null = null;
  let importFileName = '';
  let readingFile = false;

  let v2: {
    categories: Category[];
    accountTags: Tag[];
    accounts: Account[];
    operationTags: Tag[];
    operations: Transaction[];
    currencyRates: CurrencyRate[];
    groupings: Grouping[];
    repeatings?: Repeating[];
    knownPlaces?: KnownPlace[];
    debtContacts?: DebtContact[];
    debtRecords?: DebtRecord[];
    participants?: Participant[];
    virtualWallets?: VirtualWallet[];
    walletTransfers?: WalletTransfer[];
    walletsEnabled?: boolean;
  } = {
    categories: [],
    accountTags: [],
    accounts: [],
    operationTags: [],
    operations: [],
    currencyRates: [],
    groupings: [],
    repeatings: [],
    knownPlaces: [],
  };

  let parsed = false;
  const rawCategories = categoriesService.$rawItems;
  const rawAccountTags = accountTagsService.$rawItems;
  const rawAccounts = accountsService.$rawItems;
  const rawOperationTags = operationTagsService.$rawItems;
  const rawOperations = operationsService.$rawItems;
  const rawCurrencyRates = currencyRatesService.$rawItems;
  const rawGroupings = groupingsService.$rawItems;
  const rawRepeatings = repeatingsService.$rawItems;
  const rawDebtContacts = debtContactsService.$rawItems;
  const rawDebtRecords = debtRecordsService.$rawItems;

  function parseInput() {
    parsed = false;
    try {
      const data: unknown = JSON.parse(rawImport.replace(/^\uFEFF/, ''));
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid import object');
      const values = data as Record<string, unknown>;
      if (
        !Object.keys(current).some((key) => Object.hasOwn(values, key)) ||
        Object.entries(values).some(
          ([key, value]) => Object.hasOwn(current, key) && key !== 'walletsEnabled' && !Array.isArray(value),
        ) ||
        (values.walletsEnabled !== undefined && typeof values.walletsEnabled !== 'boolean')
      ) {
        throw new Error('Invalid import collections');
      }
      v2 = data as typeof v2;
      parsed = true;
    } catch {
      showErrorToast($translate('import_export.invalid_json'), { testId: 'ImportParseErrorToast' });
    }
  }

  async function readImportFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || readingFile || uploading) return;
    readingFile = true;
    parsed = false;
    importFileName = '';
    try {
      rawImport = (await file.text()).replace(/^\uFEFF/, '');
      importFileName = file.name;
      parseInput();
    } catch {
      showErrorToast($translate('import_export.file_read_failure'), { testId: 'ImportFileErrorToast' });
    } finally {
      readingFile = false;
    }
  }

  $: current = {
    walletsEnabled: $memberSettingsStore?.walletsEnabled ?? false,
    participants: $participantHistoryStore,
    virtualWallets: $walletsStore,
    walletTransfers: $walletTransfersStore,
    categories: $rawCategories,
    accountTags: $rawAccountTags,
    accounts: $rawAccounts,
    operationTags: $rawOperationTags,
    operations: $rawOperations,
    currencyRates: $rawCurrencyRates,
    groupings: $rawGroupings,
    repeatings: $rawRepeatings,
    knownPlaces: $memberSettingsStore?.knownPlaces ?? [],
    debtContacts: $rawDebtContacts,
    debtRecords: $rawDebtRecords,
  };

  $: currentJson = JSON.stringify(current, null, 2);
  $: currentJsonFile = new Blob([currentJson], { type: 'text/json' });

  let uploading = false;
  let textboxVisible = false;

  async function addToJournal() {
    function notExists<T>(items: T[]) {
      return (item: T) => !items.some((x) => deepEqual(x, item));
    }

    try {
      uploading = true;

      await mainService.init();

      let count = 0;
      if (
        v2.walletsEnabled !== undefined &&
        v2.walletsEnabled !== membersService.selectedMemberSettings?.walletsEnabled
      ) {
        await membersService.updateWalletsEnabled(v2.walletsEnabled, false);
        count += 1;
      }
      for (const participant of v2.participants?.filter(notExists(participantsService.items)) ?? []) {
        await journalService.addOperationToQueue({ participant }, { upload: false });
        count += 1;
      }
      for (const virtualWallet of v2.virtualWallets?.filter(notExists(walletsService.items)) ?? []) {
        await journalService.addOperationToQueue({ virtualWallet }, { upload: false });
        count += 1;
      }
      for (const walletTransfer of v2.walletTransfers?.filter(notExists(walletTransfersService.items)) ?? []) {
        await journalService.addOperationToQueue({ walletTransfer }, { upload: false });
        count += 1;
      }

      for (const debtContact of v2.debtContacts?.filter(notExists(debtContactsService.items)) ?? []) {
        await journalService.addOperationToQueue({ debtContact }, { upload: false });
        count += 1;
      }
      for (const debtRecord of v2.debtRecords?.filter(notExists(debtRecordsService.items)) ?? []) {
        await journalService.addOperationToQueue({ debtRecord }, { upload: false });
        count += 1;
      }

      for (const category of v2.categories?.filter(notExists(categoriesService.items)) ?? []) {
        await journalService.addOperationToQueue({ category }, { upload: false });
        count += 1;
      }

      for (const accountTag of v2.accountTags?.filter(notExists(accountTagsService.items)) ?? []) {
        await journalService.addOperationToQueue({ accountTag }, { upload: false });
        count += 1;
      }

      for (const account of v2.accounts?.filter(notExists(accountsService.items)) ?? []) {
        await journalService.addOperationToQueue({ account }, { upload: false });
        count += 1;
      }

      for (const tag of v2.operationTags?.filter(notExists(operationTagsService.items)) ?? []) {
        await journalService.addOperationToQueue({ tag }, { upload: false });
        count += 1;
      }

      for (const currencyRate of v2.currencyRates?.filter(notExists(currencyRatesService.items)) ?? []) {
        await journalService.addOperationToQueue({ currencyRate }, { upload: false });
        count += 1;
      }

      for (const repeating of v2.repeatings?.filter(notExists(repeatingsService.items)) ?? []) {
        await journalService.addOperationToQueue({ repeating }, { upload: false });
        count += 1;
      }

      for (const transaction of v2.operations?.filter(notExists(operationsService.items)) ?? []) {
        await journalService.addOperationToQueue({ transaction }, { upload: false });
        count += 1;
      }

      for (const grouping of v2.groupings?.filter(notExists(groupingsService.items)) ?? []) {
        await journalService.addOperationToQueue({ grouping }, { upload: false });
        count += 1;
      }

      if (v2.knownPlaces && !deepEqual(v2.knownPlaces, membersService.selectedMemberSettings?.knownPlaces ?? [])) {
        await membersService.updateKnownPlaces(v2.knownPlaces, { upload: false });
        count += Math.max(1, v2.knownPlaces.length);
      }

      await journalService.applyChangesToSubscribers(journalService.queue, true);

      if (!membersService.isGuest) {
        await journalService.uploadQueue();
      }

      if (count === 0) {
        showInfoToast($translate('import_export.nothing_to_import'));
      } else {
        showSuccessToast($translate('import_export.import_success', { values: { count } }), {
          testId: 'ImportSuccessToast',
        });
      }
    } catch (e) {
      showErrorToast(`${$translate('import_export.import_failure')}\n${e}`);
    } finally {
      uploading = false;
    }
  }

  // Journal compaction

  const isGuest = membersService.isGuest;

  const statsFetcher = useFetch<undefined, JournalStatsResponseData>('GET', '/api/v2/journal/compact');
  const compactFetcher = useFetch<CompactJournalRequestData, CompactJournalResponseData>(
    'POST',
    '/api/v2/journal/compact',
  );
  const compacting = compactFetcher.loading;

  let journalStats: JournalStatsResponseData | null = null;
  let compactModalOpened = false;

  async function loadJournalStats() {
    try {
      journalStats = await statsFetcher.fetch();
    } catch (e) {
      logger.error('Failed to load journal stats', e);
      showErrorToast($translate('import_export.journal_load_failure'));
    }
  }

  async function compactJournal() {
    try {
      // Make sure the latest state is applied and nothing is waiting for upload
      await journalService.syncWithServer();
      if (journalService.queue.length > 0) {
        showErrorToast($translate('import_export.compact_queue_not_empty'));
        return;
      }
      const result = await compactFetcher.fetch({ syncNumber: journalService.syncNumber });
      compactModalOpened = false;
      showSuccessToast(
        $translate('import_export.compact_success', { values: { before: result.before, after: result.after } }),
      );
      await loadJournalStats();
    } catch (e) {
      logger.error('Failed to compact journal', e);
      if (isApiError(e) && e.status === 409) {
        showErrorToast($translate('import_export.compact_conflict'));
      } else {
        showErrorToast(`${$translate('import_export.compact_failure')}\n${e}`);
      }
    }
  }

  onMount(() => {
    if (!isGuest) void loadJournalStats();
  });

  const logOperationsKeys = () => {
    const operationsByAccount = groupByKey($operationsStore, 'accountId');
    logger.log('Logging operations keys for each account');
    Object.entries(operationsByAccount).forEach(([accountId, operations]) => {
      logger.debug({
        account: operations[0]?.account ?? accountId,
        operationsKeys: [...keyTransactions(operations).keyedItemsMap.keys()],
      });
    });
    showSuccessToast($translate('import_export.operations_keys_logged'));
  };
</script>

<Layout
  section={Settings}
  sectionTitle={$translate('settings.title')}
  title={$translate('import_export.title')}
  leftSlot={HeaderBackButton}
>
  <div class="container p-1">
    <h2>{$translate('import_export.import')}</h2>
    <input
      type="file"
      accept=".json,application/json,text/json"
      aria-label={$translate('import_export.choose_file')}
      bind:this={importFileInput}
      on:change={readImportFile}
      disabled={readingFile || uploading}
      data-testId="ImportFileInput"
      hidden
    />
    <Button
      class="mb-1 w-full"
      color="white"
      bordered
      disabled={readingFile || uploading}
      onClick={() => importFileInput?.click()}
      testId="ChooseImportFileButton"
    >
      {$translate(readingFile ? 'import_export.reading_file' : 'import_export.choose_file')}
    </Button>
    {#if importFileName}<p class="import-file-name" role="status" data-testId="ImportFileName">{importFileName}</p>{/if}
    <label class="flex-col gap-0.5">
      <span>{$translate('import_export.raw_data_json')}:</span>
      <textarea
        class="text-area-json"
        data-testId="ImportTextArea"
        bind:value={rawImport}
        disabled={readingFile || uploading}
        on:input={() => {
          parsed = false;
          importFileName = '';
        }}></textarea>
    </label>

    <Button
      data-testId="ParseJsonButton"
      class="mt-1 w-full"
      onClick={parseInput}
      disabled={readingFile || uploading}
      color="white"
      bordered
    >
      {$translate('import_export.parse_data')}
    </Button>

    {#if parsed}
      <p>
        <span>{$translate('import_export.categories')}: <b>{v2.categories?.length ?? 0}</b>,</span>
        <span>{$translate('import_export.account_tags')}: <b>{v2.accountTags?.length ?? 0}</b>,</span>
        <span>{$translate('import_export.accounts')}: <b>{v2.accounts?.length ?? 0}</b>,</span>
        <span>{$translate('import_export.operation_tags')}: <b>{v2.operationTags?.length ?? 0}</b>,</span>
        <span>{$translate('import_export.operations')}: <b>{v2.operations?.length ?? 0}</b>,</span>
        <span>{$translate('import_export.currency_rates')}: <b>{v2.currencyRates?.length ?? 0}</b></span>
        <span>{$translate('import_export.groupings')}: <b>{v2.groupings?.length ?? 0}</b>,</span>
        <span>{$translate('import_export.repeatings')}: <b>{v2.repeatings?.length ?? 0}</b></span>
        <span>{$translate('debts.contacts')}: <b>{v2.debtContacts?.length ?? 0}</b></span>
        <span>{$translate('debts.title')}: <b>{v2.debtRecords?.length ?? 0}</b></span>
        <span>{$translate('settings.known_places')}: <b>{v2.knownPlaces?.length ?? 0}</b></span>
        <span>{$translate('wallets.participants')}: <b>{v2.participants?.length ?? 0}</b></span>
        <span>{$translate('wallets.title')}: <b>{v2.virtualWallets?.length ?? 0}</b></span>
        <span>{$translate('wallets.transfer_count')}: <b>{v2.walletTransfers?.length ?? 0}</b></span>
      </p>

      <Button data-testId="AddToJournalButton" disabled={uploading} class="w-full" onClick={addToJournal}>
        {$translate(uploading ? 'import_export.uploading' : 'import_export.start_import')}
      </Button>
    {/if}

    <h2>{$translate('import_export.export')}</h2>
    <label class="flex-col gap-0.5">
      <span>{$translate('import_export.raw_data_json')}:</span>
      {#if textboxVisible}
        <textarea class="text-area-json" value={currentJson} data-testId="ExportTextArea"></textarea>
      {:else}
        <Button
          class="w-full"
          color="white"
          bordered
          onClick={() => (textboxVisible = true)}
          testId="ShowExportTextAreaButton"
        >
          {$translate('import_export.show_textbox')}
        </Button>
      {/if}
    </label>
    <p>
      <span>{$translate('import_export.categories')}: <b>{current.categories?.length ?? 0}</b>,</span>
      <span>{$translate('import_export.account_tags')}: <b>{current.accountTags?.length ?? 0}</b>,</span>
      <span>{$translate('import_export.accounts')}: <b>{current.accounts?.length ?? 0}</b>,</span>
      <span>{$translate('import_export.operation_tags')}: <b>{current.operationTags?.length ?? 0}</b>,</span>
      <span>{$translate('import_export.operations')}: <b>{current.operations?.length ?? 0}</b>,</span>
      <span>{$translate('import_export.currency_rates')}: <b>{current.currencyRates?.length ?? 0}</b></span>
      <span>{$translate('import_export.groupings')}: <b>{current.groupings?.length ?? 0}</b>,</span>
      <span>{$translate('import_export.repeatings')}: <b>{current.repeatings?.length ?? 0}</b></span>
      <span>{$translate('debts.contacts')}: <b>{current.debtContacts.length}</b></span>
      <span>{$translate('debts.title')}: <b>{current.debtRecords.length}</b></span>
      <span>{$translate('settings.known_places')}: <b>{current.knownPlaces?.length ?? 0}</b></span>
      <span>{$translate('wallets.participants')}: <b>{current.participants.length}</b></span>
      <span>{$translate('wallets.title')}: <b>{current.virtualWallets.length}</b></span>
      <span>{$translate('wallets.transfer_count')}: <b>{current.walletTransfers.length}</b></span>
    </p>
    <a href={URL.createObjectURL(currentJsonFile)} download={`export-${dayjs().format('YYYY-MM-DD')}.json`}>
      <Button class="w-full">{$translate('import_export.save')}</Button>
    </a>

    {#if !isGuest}
      <h2>{$translate('import_export.journal')}</h2>
      <p>
        {#if journalStats}
          {$translate('import_export.journal_records', {
            values: { count: journalStats.itemsCount, syncNumber: journalStats.syncNumber ?? 0 },
          })}
        {:else}
          {$translate('common.loading')}
        {/if}
      </p>
      <p class="hint">{$translate('import_export.compact_description')}</p>
      <Button
        class="w-full"
        color="white"
        bordered
        disabled={!journalStats || journalStats.itemsCount <= 1}
        onClick={() => (compactModalOpened = true)}
        testId="CompactJournalButton"
      >
        {$translate('import_export.compact')}
      </Button>
    {/if}

    <h3>{$translate('import_export.other_features')}</h3>
    <Button onClick={logOperationsKeys} color="white" bordered>
      {$translate('import_export.log_operations_keys')}
    </Button>
  </div>
</Layout>

<Modal bind:opened={compactModalOpened} header={$translate('import_export.compact')} width={25}>
  <div class="flex-col gap-1">
    <p class="m-0">{$translate('import_export.compact_confirm')}</p>
    <ConfirmationActions onCancel={() => (compactModalOpened = false)} disabled={$compacting}>
      <Button onClick={compactJournal} disabled={$compacting} testId="CompactJournalConfirmButton">
        {$translate($compacting ? 'common.loading' : 'import_export.compact')}
      </Button>
    </ConfirmationActions>
  </div>
</Modal>

<style>
  .import-file-name {
    overflow-wrap: anywhere;
  }
  .container {
    height: 100%;
  }
  .hint {
    font-size: 0.9rem;
    color: var(--secondary-text-color);
  }
  textarea {
    border-radius: 0.75rem;
    padding: 0.75rem;
    border: 1px solid var(--border-color);
  }
  :global(body.dark-mode textarea) {
    color-scheme: dark;
  }
  .text-area-json {
    resize: vertical;
    min-height: 150px;
    width: 100%;
  }
</style>
