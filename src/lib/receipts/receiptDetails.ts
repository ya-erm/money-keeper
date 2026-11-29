import type { Transaction } from '#lib/data/interfaces.js';
import { getReceiptAddress } from './locationDefaults';
import { getReceiptOrganizationName } from './organizationDefaults';
import { toPurchaseItems } from './purchaseItems';
import type { ReceiptDetails, SerbianReceipt } from './serbianReceipt';

export type ReceiptDetailsRequest = {
  promise: Promise<ReceiptDetails>;
  abort: () => void;
};

/** A request can be handed from the scanner to the operation without restarting it. */
export function requestReceiptDetails(url: string): ReceiptDetailsRequest {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const promise = (async () => {
    try {
      const response = await fetch('/api/receipts/serbia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Receipt details unavailable');
      const details: ReceiptDetails = await response.json();
      // Validate before a late response can modify a saved operation.
      toPurchaseItems(details.items);
      return details;
    } finally {
      clearTimeout(timeout);
    }
  })();
  return { promise, abort: () => controller.abort() };
}

/** Read the latest operation rather than saving an old form snapshot. */
export function mergeReceiptDetails(operation: Transaction, receipt: SerbianReceipt): Transaction | undefined {
  if (operation.deleted || operation.receiptUrl !== receipt.url || !receipt.details) return;
  const next = { ...operation };
  const organization = getReceiptOrganizationName(receipt.details);
  const address = getReceiptAddress(receipt.details);
  if (organization) next.receiptOrganizationName = organization;
  if (address) next.receiptAddress = address;
  if (!next.comment?.trim() && organization) next.comment = organization;
  if (!next.purchaseItems?.length && receipt.details.items.length)
    next.purchaseItems = toPurchaseItems(receipt.details.items);
  return JSON.stringify(next) === JSON.stringify(operation) ? undefined : next;
}

type EnrichmentOptions = {
  onDraft: (receipt: SerbianReceipt) => void;
  onSettled: () => void;
  onError: () => void;
  readSaved: (id: string) => Transaction | undefined;
  save: (transaction: Transaction) => Promise<void>;
  isCurrentWorkspace: () => boolean;
};

/** Own the handoff across form saving/unmounting, including a response received during Save. */
export function followReceiptDetails(
  receipt: SerbianReceipt,
  request: ReceiptDetailsRequest,
  options: EnrichmentOptions,
) {
  let cancelled = false;
  let disposed = false;
  let saving = false;
  let appliedToDraft = false;
  let savedId: string | undefined;
  let resolved: SerbianReceipt | undefined;
  const deliver = async () => {
    if (cancelled || !resolved || saving || appliedToDraft || !options.isCurrentWorkspace()) return;
    if (savedId) {
      const current = options.readSaved(savedId);
      const next = current && mergeReceiptDetails(current, resolved);
      if (next) await options.save(next);
    } else if (!disposed) {
      options.onDraft(resolved);
      appliedToDraft = true;
    }
  };
  const reportError = () => {
    if (!cancelled && options.isCurrentWorkspace()) options.onError();
  };
  const cancel = () => {
    cancelled = true;
    request.abort();
  };
  void request.promise
    .then(async (details) => {
      resolved = { ...receipt, details };
      await deliver();
    })
    .catch(reportError)
    .finally(() => {
      if (!cancelled) options.onSettled();
    });
  return {
    cancel,
    dispose() {
      disposed = true;
      // A successful save may unmount the form before its promise returns.
      if (!saving && !savedId) cancel();
    },
    beginSave(operation: Transaction) {
      if (cancelled || operation.receiptUrl !== receipt.url) return;
      saving = true;
      return {
        async complete() {
          savedId = operation.id;
          saving = false;
          await deliver().catch(reportError);
        },
        async failed() {
          saving = false;
          if (disposed) cancel();
          else await deliver().catch(reportError);
        },
      };
    },
  };
}
