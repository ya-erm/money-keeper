import { describe, expect, it } from 'vitest';

import type { Account, Category, JournalItem, Transaction } from './interfaces';
import { countSnapshotEntities, reduceJournal, UnknownJournalKeyError } from './snapshot';

const category: Category = { id: 'cat-1', name: 'Food', type: 'OUT' };
const account: Account = { id: 'acc-1', name: 'Cash', currency: 'RSD' };

function transaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'op-1',
    accountId: account.id,
    categoryId: category.id,
    date: '2026-08-01T10:00:00+02:00',
    amount: 100,
    ...overrides,
  };
}

describe('reduceJournal', () => {
  it('preserves the workspace currency and explicit resets through compaction', () => {
    const legacy = reduceJournal([]);
    expect(legacy).not.toHaveProperty('currency');
    const snapshot = reduceJournal([
      { order: 1, data: { snapshot: legacy } },
      { order: 2, data: { currency: 'RSD' } },
      { order: 3, data: { participant: { id: 'alex', name: 'Alex', currency: 'EUR' } } },
    ]);
    expect(snapshot.currency).toBe('RSD');
    expect(snapshot.participants?.[0].currency).toBe('EUR');
    expect(countSnapshotEntities(snapshot)).toBe(1);
    expect(reduceJournal([{ order: 3, data: { snapshot } }]).currency).toBe('RSD');
    const cleared = reduceJournal([
      { order: 4, data: { currency: null } },
      { order: 3, data: { snapshot } },
    ]);
    expect(cleared.currency).toBeNull();
    expect(reduceJournal([{ order: 4, data: { snapshot: cleared } }]).currency).toBeNull();
  });

  it('preserves participant avatar preferences through journal compaction and JSON backups', () => {
    const participant = {
      id: 'alex',
      name: 'Alex',
      avatarColor: '#2563eb',
      avatarIcon: 'mdi:cat',
      avatarId: 'c03cd2f9-25df-46a6-953c-c23e7c147d11',
    };
    const snapshot = reduceJournal([{ order: 1, data: { participant } }]);
    const imported = reduceJournal([{ order: 1, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } }]);
    expect(imported.participants).toEqual([participant]);
    const reset = { id: 'alex', name: 'Alex' };
    expect(
      reduceJournal([
        { order: 1, data: { snapshot: imported } },
        { order: 2, data: { participant: reset } },
      ]).participants,
    ).toEqual([reset]);
  });
  it('preserves contacts, manual debts and embedded payment portions through compaction and old backups', () => {
    const debtContact = {
      id: 'anna',
      name: 'Anna',
      grammaticalForm: 'feminine' as const,
      avatarColor: 'transparent',
      avatarId: 'c03cd2f9-25df-46a6-953c-c23e7c147d11',
    };
    const debtRecord = { id: 'old-debt', contactId: 'anna', amount: -20, currency: 'EUR', date: '2026-11-01' };
    const operation = transaction({
      debt: { kind: 'expense', shares: [{ contactId: 'anna', amount: 1, currency: 'EUR' }], personalAmount: 50 },
    });
    const snapshot = reduceJournal([
      { order: 1, data: { debtContact } },
      { order: 2, data: { debtRecord } },
      { order: 3, data: { transaction: operation } },
    ]);
    const restored = reduceJournal([{ order: 3, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } }]);
    expect(restored.debtContacts).toEqual([debtContact]);
    expect(restored.debtRecords).toEqual([debtRecord]);
    expect(restored.operations).toEqual([operation]);
    const legacy = JSON.parse(JSON.stringify(snapshot));
    delete legacy.debtContacts;
    delete legacy.debtRecords;
    expect(reduceJournal([{ order: 4, data: { snapshot: legacy } }]).debtContacts).toEqual([]);
    const deleted = reduceJournal([{ order: 1, data: { debtContact: { ...debtContact, deleted: true } } }], {
      deleted: 'referenced',
    });
    expect(deleted.debtContacts).toHaveLength(1);
  });
  it('keeps deposit terms through compaction and drops them when the account type changes', () => {
    const deposit: Account = {
      ...account,
      product: {
        type: 'deposit',
        annualRate: 7.25,
        openedOn: '2026-01-31',
        termMonths: 1,
        maturesOn: '2026-02-28',
        autoRenew: true,
      },
    };
    const legacy = { ...account, id: 'legacy' };
    const snapshot = reduceJournal([
      { order: 1, data: { account: deposit } },
      { order: 2, data: { account: legacy } },
    ]);
    const backup = { order: 2, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } };
    expect(reduceJournal([backup]).accounts).toEqual([deposit, legacy]);
    expect(reduceJournal([backup, { order: 3, data: { account } }]).accounts).toEqual([account, legacy]);
  });

  it('preserves per-account QR scan preferences through journal updates, compaction and JSON backups', () => {
    const enabled = { ...account, showReceiptScanButton: true };
    const legacy = { ...account, id: 'legacy-account' };
    const snapshot = reduceJournal([
      { order: 1, data: { account: enabled } },
      { order: 2, data: { account: legacy } },
    ]);
    const imported = reduceJournal([{ order: 2, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } }]);
    expect(imported.accounts).toEqual([enabled, legacy]);

    const disabled = { ...enabled, showReceiptScanButton: false };
    const updated = reduceJournal([
      { order: 2, data: { snapshot: imported } },
      { order: 3, data: { account: disabled } },
    ]);
    expect(updated.accounts).toEqual([disabled, legacy]);
  });

  it('retains receipt fields independently of bank descriptions through compaction and JSON export', () => {
    const operation = transaction({
      description: 'Bank statement description',
      receiptUrl: 'https://suf.purs.gov.rs/v/?vl=example',
      receiptOrganizationName: 'LIDL SRBIJA KD',
      receiptAddress: 'Test Street 12, Novi Sad',
      locationLat: 45.2671,
      locationLng: 19.8335,
      comment: 'Лидл',
      purchaseItems: [{ name: 'Cheese', quantity: 1, unitPrice: 100, total: 100 }],
    });
    const snapshot = reduceJournal([{ order: 1, data: { transaction: operation } }]);
    const compacted = reduceJournal([{ order: 1, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } }]);
    expect(compacted.operations).toEqual([operation]);
  });

  it('removes cleared organization metadata when a complete edited operation replaces the original', () => {
    const original = transaction({ receiptOrganizationName: 'LIDL SRBIJA KD', comment: 'Лидл' });
    const edited = transaction({ receiptUrl: 'https://example.com/new-receipt', comment: 'Лидл' });
    const snapshot = reduceJournal([
      { order: 1, data: { transaction: original } },
      { order: 2, data: { transaction: edited } },
    ]);
    const compacted = reduceJournal([{ order: 2, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } }]);
    expect(compacted.operations).toEqual([edited]);
    expect(compacted.operations[0]).not.toHaveProperty('receiptOrganizationName');
  });

  it('keeps legacy operations without receipt organization metadata unchanged', () => {
    const operation = transaction({ comment: 'Not a reliable organization identity' });
    const snapshot = reduceJournal([{ order: 1, data: { transaction: operation } }]);
    const imported = reduceJournal([{ order: 2, data: { snapshot: JSON.parse(JSON.stringify(snapshot)) } }]);
    expect(imported.operations).toEqual([operation]);
    expect(imported.operations[0]).not.toHaveProperty('receiptOrganizationName');
  });

  it('returns empty snapshot for empty journal', () => {
    const snapshot = reduceJournal([]);
    expect(countSnapshotEntities(snapshot)).toBe(0);
    expect(snapshot.accountsOrder).toBeUndefined();
  });

  it('collects entities of every kind', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { category } },
      { order: 2, data: { account } },
      { order: 3, data: { accountTag: { id: 'atag-1', name: 'Bank' } } },
      { order: 4, data: { tag: { id: 'tag-1', name: 'Trip' } } },
      { order: 5, data: { transaction: transaction() } },
      { order: 6, data: { currencyRate: { id: 'rate-1', cur1: 'EUR', cur2: 'RSD', rate: 117 } } },
      { order: 7, data: { grouping: { id: 'grp-1', name: 'Family' } } },
      { order: 8, data: { repeating: { id: 'rep-1', count: 1, interval: 'month' } } },
      { order: 9, data: { accountsOrder: ['acc-1'] } },
      { order: 10, data: { categoriesInOrder: ['cat-in'], categoriesOutOrder: ['cat-1'] } },
    ];

    const snapshot = reduceJournal(journal);

    expect(snapshot.categories).toEqual([category]);
    expect(snapshot.accounts).toEqual([account]);
    expect(snapshot.accountTags).toHaveLength(1);
    expect(snapshot.operationTags).toHaveLength(1);
    expect(snapshot.operations).toEqual([transaction()]);
    expect(snapshot.currencyRates).toHaveLength(1);
    expect(snapshot.groupings).toHaveLength(1);
    expect(snapshot.repeatings).toHaveLength(1);
    expect(snapshot.accountsOrder).toEqual(['acc-1']);
    expect(snapshot.categoriesInOrder).toEqual(['cat-in']);
    expect(snapshot.categoriesOutOrder).toEqual(['cat-1']);
  });

  it('applies items by order regardless of input order, last write wins', () => {
    const journal: JournalItem[] = [
      { order: 3, data: { transaction: transaction({ amount: 300 }) } },
      { order: 1, data: { transaction: transaction({ amount: 100 }) } },
      { order: 2, data: { transaction: transaction({ amount: 200 }) } },
    ];

    const snapshot = reduceJournal(journal);

    expect(snapshot.operations).toEqual([transaction({ amount: 300 })]);
  });

  it('keeps the latest settings only', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { accountsOrder: ['a', 'b'] } },
      { order: 2, data: { accountsOrder: ['b', 'a'] } },
    ];

    expect(reduceJournal(journal).accountsOrder).toEqual(['b', 'a']);
  });

  it('drops deleted entities by default', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { transaction: transaction() } },
      { order: 2, data: { transaction: transaction({ deleted: true }) } },
      { order: 3, data: { category } },
      { order: 4, data: { category: { ...category, deleted: true } } },
    ];

    const snapshot = reduceJournal(journal);

    expect(snapshot.operations).toEqual([]);
    expect(snapshot.categories).toEqual([]);
  });

  it('keeps all deleted entities with "all" option', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { transaction: transaction({ deleted: true }) } },
      { order: 2, data: { category: { ...category, deleted: true } } },
    ];

    const snapshot = reduceJournal(journal, { deleted: 'all' });

    expect(snapshot.operations).toEqual([transaction({ deleted: true })]);
    expect(snapshot.categories).toEqual([{ ...category, deleted: true }]);
  });

  it('keeps deleted entities except operations with "referenced" option', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { transaction: transaction({ deleted: true }) } },
      { order: 2, data: { category: { ...category, deleted: true } } },
      { order: 3, data: { account: { ...account, deleted: true } } },
    ];

    const snapshot = reduceJournal(journal, { deleted: 'referenced' });

    expect(snapshot.operations).toEqual([]);
    expect(snapshot.categories).toEqual([{ ...category, deleted: true }]);
    expect(snapshot.accounts).toEqual([{ ...account, deleted: true }]);
  });

  it('restores an entity that was deleted and then saved again', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { transaction: transaction({ deleted: true }) } },
      { order: 2, data: { transaction: transaction({ amount: 50 }) } },
    ];

    expect(reduceJournal(journal).operations).toEqual([transaction({ amount: 50 })]);
  });

  it('snapshot item replaces everything before it and later items apply on top', () => {
    const journal: JournalItem[] = [
      { order: 1, data: { transaction: transaction({ id: 'old', amount: 1 }) } },
      { order: 2, data: { category: { id: 'old-cat', name: 'Old', type: 'IN' } } },
      { order: 3, data: { accountsOrder: ['old'] } },
      {
        order: 4,
        data: {
          snapshot: {
            categories: [category, { id: 'deleted-cat', name: 'Deleted', type: 'OUT', deleted: true }],
            accountTags: [],
            accounts: [account],
            operationTags: [],
            operations: [transaction()],
            currencyRates: [],
            groupings: [],
            repeatings: [],
            categoriesOutOrder: ['cat-1'],
          },
        },
      },
      { order: 5, data: { transaction: transaction({ id: 'op-2', amount: 7 }) } },
      { order: 6, data: { transaction: transaction({ deleted: true }) } },
    ];

    const snapshot = reduceJournal(journal, { deleted: 'referenced' });

    expect(snapshot.operations).toEqual([transaction({ id: 'op-2', amount: 7 })]);
    expect(snapshot.categories.map((c) => c.id)).toEqual(['cat-1', 'deleted-cat']);
    expect(snapshot.accounts).toEqual([account]);
    expect(snapshot.accountsOrder).toBeUndefined();
    expect(snapshot.categoriesOutOrder).toEqual(['cat-1']);
  });

  it('throws on unknown journal keys', () => {
    const journal = [{ order: 7, data: { somethingNew: { id: 'x' } } }] as unknown as JournalItem[];

    expect(() => reduceJournal(journal)).toThrow(UnknownJournalKeyError);
    expect(() => reduceJournal(journal)).toThrow('somethingNew');
  });

  it('ignores null and undefined values', () => {
    const journal = [{ order: 1, data: { transaction: undefined, category: null } }] as unknown as JournalItem[];

    expect(countSnapshotEntities(reduceJournal(journal))).toBe(0);
  });
});
