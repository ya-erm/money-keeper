import { store } from '#lib/store.js';
import { Logger } from '#lib/utils/logger.js';
import type { Initialisable, JournalItem, JournalSubscriber, KnownPlace, Member, MemberSettings } from './interfaces';
import { journalService } from './journal';
import { settingsService } from './settings';
import { useDB } from './useDB';

const logger = new Logger('MembersService', { disabled: false, color: '#00bbbb' });

const GUEST_UUID = 'guest';

const guest: Member = {
  login: 'guest',
  uuid: GUEST_UUID,
  publicKey: '',
  privateKey: '',
};

export class MembersService implements Initialisable, JournalSubscriber {
  // #region Private fields
  private _members = store<Member[]>([]);
  private _selectedMember = store<Member | null>(null);
  private _selectedMemberSettings = store<MemberSettings | null>(null);
  // #endregion

  // #region Public properties

  name = 'MembersService';

  /** List of all available members */
  get members() {
    return this._members.value;
  }

  /** Readable store of all available members */
  get $members() {
    return this._members.readable;
  }

  /** Selected member */
  get selectedMember() {
    return this._selectedMember.value;
  }

  /** Readable store of selected member */
  get $selectedMember() {
    return this._selectedMember.readable;
  }

  /** Selected member settings */
  get selectedMemberSettings() {
    return this._selectedMemberSettings.value;
  }

  /** Readable store of selected member settings */
  get $selectedMemberSettings() {
    return this._selectedMemberSettings;
  }

  /** Selected member is guest */
  get isGuest() {
    return this.selectedMember?.uuid === GUEST_UUID;
  }

  // #endregion

  // #region Public methods

  async init() {
    // Load from DB
    await this.loadFromDB();

    // Choose selected member
    this.chooseSelectedMember();

    // Load selected member settings
    await this.loadSelectedMemberSettings();
  }

  /** Save one member to local DB and memory */
  async save(item: Member) {
    const db = await useDB();
    await db.put('members', item);
    this._members.update((prev) => prev.concat(item));
  }

  /** @throws error if member is not selected */
  getSelectedMember() {
    if (!this.selectedMember) {
      throw new Error('No member selected');
    }
    return this.selectedMember;
  }

  /** Update sync number */
  async updateSyncNumber(value: number) {
    logger.debug('updateSyncNumber', { value });
    await this.updateSettings({ syncNumber: value });
  }

  /** Update member settings and optional save to DB */
  async updateSettings(settings: Partial<MemberSettings>, saveToDB: boolean = true) {
    await this.updateSettingsInMemory(settings);
    if (saveToDB) {
      const member = this.getSelectedMember();
      if (this.selectedMemberSettings) {
        const db = await useDB();
        await db.put('memberSettings', { ...this.selectedMemberSettings, owner: member.uuid });
      }
    }
  }

  async updateKnownPlaces(knownPlaces: KnownPlace[], options?: { saveToDB?: boolean; upload?: boolean }) {
    await this.updateSettings({ knownPlaces }, options?.saveToDB ?? true);
    await journalService.addOperationToQueue({ knownPlaces }, { upload: options?.upload ?? true });
  }

  async updateWalletsEnabled(walletsEnabled: boolean, upload = true) {
    await journalService.addOperationToQueue({ walletsEnabled }, { upload });
    await this.updateSettings({ walletsEnabled });
  }

  async updateCurrency(currency: string | null) {
    if (this.isGuest) {
      await this.updateSettings({ currency });
      return;
    }
    await journalService.addOperationToQueue({ currency }, { upload: false });
    await this.updateSettings({ currency, currencySynced: true });
    void journalService.tryUploadQueue();
  }

  /** Delete member */
  async deleteMember(member: Member) {
    const db = await useDB();
    await db.delete('members', member.uuid);
  }

  /** The sort editor captures its target when opened, before participant selection can change. */
  async saveSharedAccountsOrder(accountsOrder: string[]) {
    await journalService.addOperationToQueue({ accountsOrder });
    await this.updateSettings({ accountsOrder });
  }

  /** Save categories order */
  savCategoriesOrder(categoriesInOrder: string[], categoriesOutOrder: string[]) {
    void journalService.addOperationToQueue({ categoriesInOrder, categoriesOutOrder });
    void this.updateSettingsInMemory({ categoriesInOrder, categoriesOutOrder });
  }

  /** Apply journal updates and optional save to DB */
  async applyChanges(changes: JournalItem[], saveToDB: boolean) {
    const mergedSettings: Partial<MemberSettings> = {};
    for (const { data } of changes) {
      if (data.snapshot) {
        // Older snapshots have no currency. Preserve the device preference until migration.
        mergedSettings.accountsOrder = data.snapshot.accountsOrder ?? [];
        mergedSettings.categoriesInOrder = data.snapshot.categoriesInOrder ?? [];
        mergedSettings.categoriesOutOrder = data.snapshot.categoriesOutOrder ?? [];
        mergedSettings.knownPlaces = data.snapshot.knownPlaces ?? [];
        mergedSettings.walletsEnabled = data.snapshot.walletsEnabled ?? false;
      }
      const currency = data.currency !== undefined ? data.currency : data.snapshot?.currency;
      if (currency !== undefined) {
        mergedSettings.currency = currency;
        mergedSettings.currencySynced = true;
      }
      if (data.accountsOrder) mergedSettings.accountsOrder = data.accountsOrder;
      if (data.categoriesInOrder) mergedSettings.categoriesInOrder = data.categoriesInOrder;
      if (data.categoriesOutOrder) mergedSettings.categoriesOutOrder = data.categoriesOutOrder;
      if (data.knownPlaces) mergedSettings.knownPlaces = data.knownPlaces;
      if (data.walletsEnabled !== undefined) mergedSettings.walletsEnabled = data.walletsEnabled;
    }
    if (Object.keys(mergedSettings).length > 0) {
      await this.updateSettings({ ...mergedSettings }, saveToDB);
    }
  }

  /* Get selected member from settings or select a guest */
  chooseSelectedMember() {
    const uuid = settingsService.settings.selectedMember;
    const member = this.members.find((x) => x.uuid === uuid);
    this._selectedMember.set(member ?? guest);
    logger.debug('Selected member:', this.selectedMember?.login);
  }

  // #endregion

  /** Load all members from local DB to memory*/
  private async loadFromDB() {
    const db = await useDB();
    const items = await db.getAll('members');

    this._members.set([guest, ...items]);
  }

  /* Load selected member's settings from local DB to memory */
  private async loadSelectedMemberSettings() {
    if (!this.selectedMember) {
      return;
    }
    const db = await useDB();
    const settings = await db.get('memberSettings', this.selectedMember.uuid);
    this._selectedMemberSettings.set(settings ?? null);
  }

  /* Update settings in memory */
  private async updateSettingsInMemory(settings: Partial<MemberSettings>) {
    this._selectedMemberSettings.update((prev) => {
      const newValue = { ...prev, ...settings } as MemberSettings;
      logger.debug('Update member settings:', { prev, new: newValue });
      return newValue;
    });
  }
}

export const membersService = new MembersService();

export const membersStore = membersService.$members;
export const selectedMemberStore = membersService.$selectedMember;
export const memberSettingsStore = membersService.$selectedMemberSettings;
