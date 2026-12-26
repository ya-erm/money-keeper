import { describe, expect, it, vi } from 'vitest';
import type { Transaction } from '#lib/data/interfaces.js';
import { followReceiptDetails, mergeReceiptDetails, type ReceiptDetailsRequest } from './receiptDetails';
import type { ReceiptDetails, SerbianReceipt } from './serbianReceipt';

const details: ReceiptDetails = {
  merchant: 'Store',
  store: '',
  address: 'Street 1',
  city: 'Town',
  taxId: '',
  journal: '',
  itemsAvailable: true,
  items: [{ name: 'Cheese', quantity: 1, unitPrice: 525.7, total: 525.7 }],
};
const receipt: SerbianReceipt = {
  url: 'https://suf.purs.gov.rs/v/?vl=one',
  amount: 525.7,
  currency: 'RSD',
  date: '2026-11-29T10:00:00Z',
  number: 'one',
  type: 'OUT',
};
const operation = (): Transaction => ({
  id: 'one',
  accountId: 'account',
  categoryId: 'category',
  amount: 525.7,
  date: receipt.date,
  receiptUrl: receipt.url,
  comment: '',
});
function setup() {
  let resolve!: (details: ReceiptDetails) => void;
  let reject!: (error: Error) => void;
  const request: ReceiptDetailsRequest = {
    promise: new Promise((yes, no) => {
      resolve = yes;
      reject = no;
    }),
    abort: vi.fn(),
  };
  let current: Transaction | undefined = operation();
  const options = {
    onDraft: vi.fn(),
    onSettled: vi.fn(),
    onError: vi.fn(),
    readSaved: vi.fn(() => current),
    save: vi.fn(async (value: Transaction) => {
      current = value;
    }),
    isCurrentWorkspace: vi.fn(() => true),
  };
  const job = followReceiptDetails(receipt, request, options);
  return {
    request,
    options,
    job,
    resolve,
    reject,
    get current() {
      return current;
    },
    set current(value: Transaction | undefined) {
      current = value;
    },
  };
}
const settle = async () => {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
};

describe('receipt details handoff', () => {
  it('fills the open draft once and does not reinsert user-removed items on Save', async () => {
    const s = setup();
    s.resolve(details);
    await settle();
    expect(s.options.onDraft).toHaveBeenCalledWith({ ...receipt, details });
    const ticket = s.job.beginSave(operation());
    s.job.dispose();
    await ticket?.complete();
    expect(s.options.save).not.toHaveBeenCalled();
  });
  it('keeps downloading through a successful save and form unmount, then merges the latest record', async () => {
    const s = setup();
    const ticket = s.job.beginSave(operation());
    s.job.dispose();
    await ticket?.complete();
    expect(s.request.abort).not.toHaveBeenCalled();
    s.current = { ...operation(), amount: 600, comment: 'My edited comment', tagIds: ['tag'] };
    s.resolve(details);
    await settle();
    expect(s.current).toMatchObject({
      amount: 600,
      comment: 'My edited comment',
      tagIds: ['tag'],
      purchaseItems: details.items,
      receiptOrganizationName: 'Store',
      receiptAddress: 'Street 1, Town',
    });
    expect(s.options.onDraft).not.toHaveBeenCalled();
  });
  it('defers a response that arrives while Save is still persisting', async () => {
    const s = setup();
    const ticket = s.job.beginSave(operation());
    s.job.dispose();
    s.resolve(details);
    await settle();
    expect(s.options.save).not.toHaveBeenCalled();
    await ticket?.complete();
    expect(s.current?.purchaseItems).toEqual(details.items);
    expect(s.current?.comment).toBe('Store');
  });
  it('returns details to the live draft when saving fails', async () => {
    const s = setup();
    const ticket = s.job.beginSave(operation());
    s.resolve(details);
    await settle();
    await ticket?.failed();
    expect(s.options.onDraft).toHaveBeenCalledOnce();
    expect(s.options.save).not.toHaveBeenCalled();
  });
  it('cancels an abandoned draft and ignores a cancelled stale response', async () => {
    const s = setup();
    s.job.dispose();
    s.resolve(details);
    await settle();
    expect(s.request.abort).toHaveBeenCalledOnce();
    expect(s.options.onDraft).not.toHaveBeenCalled();
    expect(s.options.save).not.toHaveBeenCalled();
  });
  it.each(['deleted', 'other-receipt', 'other-workspace'] as const)(
    'does not update %s after saving',
    async (change) => {
      const s = setup();
      const ticket = s.job.beginSave(operation());
      await ticket?.complete();
      if (change === 'deleted') s.current = undefined;
      if (change === 'other-receipt') s.current = { ...operation(), receiptUrl: 'https://example.com/other' };
      if (change === 'other-workspace') s.options.isCurrentWorkspace.mockReturnValue(false);
      s.resolve(details);
      await settle();
      expect(s.options.save).not.toHaveBeenCalled();
    },
  );
  it('reports a download failure without modifying an operation', async () => {
    const s = setup();
    const ticket = s.job.beginSave(operation());
    s.job.dispose();
    await ticket?.complete();
    s.reject(new Error('unavailable'));
    await settle();
    expect(s.options.onError).toHaveBeenCalledOnce();
    expect(s.options.save).not.toHaveBeenCalled();
    expect(s.options.onSettled).toHaveBeenCalledOnce();
  });
});

describe('receipt enrichment of an existing operation', () => {
  it('preserves manual items, comment and accounting fields', () => {
    const current = {
      ...operation(),
      comment: 'Keep me',
      purchaseItems: [{ name: 'Edited', quantity: 2, unitPrice: 20, total: 40 }],
      debt: { kind: 'payment' as const, shares: [] },
    };
    expect(mergeReceiptDetails(current, { ...receipt, details })).toMatchObject({
      ...current,
      receiptOrganizationName: 'Store',
      receiptAddress: 'Street 1, Town',
    });
  });
  it('does not resurrect a deleted record or emit an unchanged journal entry', () => {
    expect(mergeReceiptDetails({ ...operation(), deleted: true }, { ...receipt, details })).toBeUndefined();
    const first = mergeReceiptDetails(operation(), { ...receipt, details });
    if (!first) throw new Error('Missing enriched operation');
    expect(mergeReceiptDetails(first, { ...receipt, details })).toBeUndefined();
  });
});
