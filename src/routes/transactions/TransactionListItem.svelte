<script lang="ts">
  import { categoryIconColorsStore } from '#lib/categoryAppearance.js';
  import Iconify from '@iconify/svelte';
  import Icon from '@ya-erm/svelte-ui/Icon';

  import { memberSettingsStore, settingsStore } from '#lib/data/index.js';
  import { debtContactsStore } from '#lib/data/debtContacts.js';
  import { walletHistoryByIdStore } from '#lib/data/wallets.js';
  import { operationWalletDistribution } from '#lib/wallets/distribution.js';
  import { allocationPercentages } from '#lib/wallets/percentages.js';
  import { personalAmount } from '#lib/debts/calculations.js';
  import { formatDebtMoney } from '#lib/debts/formatMoney.js';
  import type { CurrencyRate, TransactionViewModel } from '#lib/data/interfaces.js';
  import { translate } from '#lib/translate/index.js';
  import type { Messages } from '#lib/translate/messages.js';
  import { longPress } from '#lib/utils/index.js';
  import { replaceCalcExpressions } from '#lib/utils/calc.js';
  import { formatMoney } from '#lib/utils/formatMoney.js';
  import { findNearbyPlaces, isValidCoordinates } from '#lib/utils/geolocation.js';

  export let transaction: TransactionViewModel;
  export let currencyRate: CurrencyRate | null = null;
  export let hideAccount: boolean = false;
  /** Show technical description (e.g. from bank statement) under the comment */
  export let showDescription: boolean = false;
  export let onClick: ((transaction: TransactionViewModel) => void) | null = null;
  export let onLongPress: ((transaction: TransactionViewModel) => void) | null = null;
  export let selected: boolean = false;
  /** Wallet history and category analytics can show a share of the original payment. */
  export let amountOverride: number | null = null;
  export let categoryShare: { sum: number; currency: string } | undefined = undefined;
  export let linkedAmountOverride: number | null = null;
  const metadataSeparator = ' · ';

  $: categoryColors = $categoryIconColorsStore?.get(transaction.category.id);
  $: incoming = transaction.category.type === 'IN';
  $: outgoing = transaction.category.type === 'OUT';
  $: zeroShare = !!categoryShare && amountOverride === 0;
  $: isTransfer = !!transaction.linkedTransaction;
  $: percentages = allocationPercentages(transaction.walletAllocation);
  $: sharedWalletOperation = percentages.length > 1;
  $: allocationRatio = percentages.join('/');
  $: walletSegments =
    $memberSettingsStore?.walletsEnabled && $settingsStore.showOperationWalletColors && transaction.walletAllocation
      ? operationWalletDistribution(
          transaction.amount,
          transaction.walletAllocation,
          $walletHistoryByIdStore,
          $translate('wallets.unallocated'),
        )
      : [];
  $: walletRing = ringGradient(walletSegments);
  $: walletRingLabel = walletSegments
    .map(({ name, percent }) => `${name} ${formatMoney(percent, { maxPrecision: 1 })}%`)
    .join(', ');
  $: hasLocation =
    transaction.locationLat != null &&
    transaction.locationLng != null &&
    isValidCoordinates(transaction.locationLat, transaction.locationLng);
  $: combinedLocationAndItems = hasLocation && !transaction.repeating && !!transaction.purchaseItems?.length;
  $: knownPlace = findNearbyPlaces(
    transaction.locationLat != null && transaction.locationLng != null
      ? { latitude: transaction.locationLat, longitude: transaction.locationLng }
      : null,
    $memberSettingsStore?.knownPlaces ?? [],
  )[0];

  $: categoryName = transaction.category.name.startsWith('system.category')
    ? $translate(transaction.category.name as Messages)
    : transaction.category.name;

  $: rate = currencyRate?.cur1 === transaction.account.currency ? currencyRate.rate : 1 / (currencyRate?.rate ?? 1);
  $: otherCurrency = currencyRate?.cur1 === transaction.account.currency ? currencyRate.cur2 : currencyRate?.cur1;

  $: transactionAccount = {
    name: transaction.account.name,
    deleted: transaction.account.deleted,
  };

  $: linkedTransactionAccountOrCategory = isTransfer
    ? {
        name: transaction.linkedTransaction?.account?.name,
        deleted: transaction.linkedTransaction?.account?.deleted,
      }
    : {
        name: categoryName,
        deleted: transaction.category.deleted,
      };

  $: verificationProblem = transaction.verification && transaction.verification.status !== 'ok';

  $: source = outgoing ? transactionAccount : linkedTransactionAccountOrCategory;
  $: destination = incoming ? transactionAccount : linkedTransactionAccountOrCategory;

  function ringGradient(segments: ReturnType<typeof operationWalletDistribution>) {
    if (!segments.length) return undefined;
    let start = 0;
    const stops = segments.map(({ color, percent }) => {
      const end = start + percent;
      const stop = `${color} ${start}% ${end}%`;
      start = end;
      return stop;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }
</script>

<li>
  <button
    type="button"
    data-testId="TransactionListItem"
    data-id={transaction.id}
    class:interactive={!!onClick}
    class:selected
    tabindex={!onClick ? -1 : undefined}
    on:click={() => onClick?.(transaction)}
    use:longPress={() => onLongPress?.(transaction)}
    class="flex gap-0.5 items-center justify-between"
  >
    <div
      class="icon flex-center"
      class:deleted={transaction.category.deleted}
      style:background-color={categoryColors?.backgroundColor}
    >
      {#if walletRing}
        <span
          class="wallet-ring"
          style:background-image={walletRing}
          role="img"
          aria-label={walletRingLabel}
          title={walletRingLabel}
          data-testId="OperationWalletRing"
        ></span>
      {/if}
      <Icon
        name={transaction.category.icon || 'mdi:folder-outline'}
        color={categoryColors?.iconColor}
        size={1.75}
        padding={0.75}
      />
      <div class="operation-icons" class:combined={combinedLocationAndItems}>
        {#if transaction.repeating}
          <div class="repeating-icon" data-testId="RepeatingOperationIcon">
            <Icon name="mdi:repeat" size={1} />
          </div>
        {:else if hasLocation}
          <div
            class="location-icon"
            role="img"
            aria-label={$translate('transactions.geolocation')}
            title={$translate('transactions.geolocation')}
            data-testId="OperationLocationIcon"
          >
            <Iconify icon="mdi:map-marker-outline" width="1rem" height="1rem" />
          </div>
        {/if}
        {#if transaction.purchaseItems?.length}
          <div
            class="purchase-items-icon"
            role="img"
            aria-label={$translate('receipts.contents')}
            title={$translate('receipts.contents')}
            data-testId="OperationPurchaseItemsIcon"
          >
            <svg width="0.875rem" height="0.875rem" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d={combinedLocationAndItems ? 'M3 6h14M3 12h14M3 18h14' : 'M3 6h18M3 12h18M3 18h18'}
                stroke="currentColor"
                stroke-width="2.5"
              />
            </svg>
          </div>
        {/if}
      </div>
      {#if verificationProblem}
        <div class="verification-icon" data-testId="VerificationProblemIcon" title={transaction.verification?.status}>
          <Icon name="mdi:alert-circle" size={1} />
        </div>
      {/if}
    </div>
    <div class="text flex-col flex-grow items-start">
      <div class="header flex items-center">
        {#if isTransfer}
          <span class="source" class:deleted={source.deleted}>{source.name}</span>
          <Icon name="mdi:chevron-right" size={1.25} />
          <span class="destination" class:deleted={destination.deleted}>{destination.name} </span>
        {:else}
          {#if (outgoing && !hideAccount) || incoming}
            <span class="source" class:deleted={source.deleted}>{source.name}</span>
          {/if}
          {#if !hideAccount}
            <Icon name="mdi:chevron-right" size={1.25} />
          {/if}
          {#if (incoming && !hideAccount) || outgoing}
            <span class="destination" class:deleted={destination.deleted}>{destination.name}</span>
          {/if}
        {/if}
      </div>
      {#if transaction.comment || (showDescription && transaction.description)}
        <div class="comment small-text">
          {transaction.comment ? replaceCalcExpressions(transaction.comment) : ''}{transaction.comment &&
          showDescription &&
          transaction.description
            ? ' · '
            : ''}{showDescription ? (transaction.description ?? '') : ''}
        </div>
      {/if}
      {#if knownPlace?.name || transaction.debt || sharedWalletOperation || transaction.tags?.length}
        <div class="metadata" class:shared={sharedWalletOperation} data-testId="OperationMetadata">
          {#if knownPlace?.name}<span class="place-name" data-testId="OperationPlaceName">{knownPlace.name}</span
            >{/if}{#if knownPlace?.name && (transaction.debt || sharedWalletOperation)}
            <span class="metadata-separator">·</span>
          {/if}
          {#if transaction.debt}<span class="debt-info" data-testId="TransactionDebtInfo">
              <span class="debt-symbol" data-testId="TransactionDebtIcon" aria-hidden="true"
                ><Icon name="mdi:account-cash-outline" size={1} /></span
              >
              <span class="debt-description"
                >{transaction.debt.shares
                  .map((share) => $debtContactsStore.find((contact) => contact.id === share.contactId)?.name ?? '…')
                  .join(', ')}
                {#if outgoing && !categoryShare && personalAmount(transaction) > 0}{metadataSeparator}{$translate(
                    'debts.me',
                  )}: {formatDebtMoney(personalAmount(transaction), {
                    currency: transaction.account.currency,
                  })}{/if}</span
              >
            </span>{/if}{#if transaction.debt && sharedWalletOperation}
            <span class="metadata-separator">·</span>
          {/if}
          {#if sharedWalletOperation}<span
              class="participants-symbol"
              role="img"
              aria-label={`${$translate('wallets.shared_operation')}: ${allocationRatio}`}
              title={`${$translate('wallets.shared_operation')}: ${allocationRatio}`}
              data-testId="OperationWalletAllocation"
              ><Icon name="ion:people-outline" size={1} /><span>{allocationRatio}</span></span
            >{/if}
          {#if transaction.tags?.length}
            <span class="tags">
              {#each transaction.tags as tag (tag.id)}
                <span class="tag" class:deleted={tag.deleted}>#{tag.name}</span>
              {/each}
            </span>
          {/if}
        </div>
      {/if}
    </div>
    <div class="flex-col items-end" class:category-share={categoryShare}>
      {#if !!transaction.anotherCurrencyAmount && amountOverride === null}
        <span class="other-money-value">
          {formatMoney(transaction.anotherCurrencyAmount, { currency: transaction.anotherCurrency ?? undefined })}
        </span>
      {/if}
      <span class="amount" class:incoming={incoming && !zeroShare} class:outgoing={outgoing && !zeroShare}>
        <span
          >{zeroShare ? '' : incoming ? '+' : outgoing ? '-' : ''}{formatMoney(
            amountOverride ?? transaction.amount,
          )}</span
        >
        <span class="small-text">{transaction.account.currency}</span>
      </span>
      {#if linkedAmountOverride !== null && transaction.linkedTransaction}
        <span
          class="amount"
          class:incoming={transaction.linkedTransaction.category.type === 'IN'}
          class:outgoing={transaction.linkedTransaction.category.type === 'OUT'}
          data-testId="WalletLinkedAmount"
        >
          <span
            >{transaction.linkedTransaction.category.type === 'IN' ? '+' : '-'}{formatMoney(linkedAmountOverride)}</span
          >
          <span class="small-text">{transaction.linkedTransaction.account.currency}</span>
        </span>
      {/if}
      {#if categoryShare && categoryShare.currency !== transaction.account.currency && categoryShare.sum !== 0}
        <span class="other-money-value">
          {formatMoney(Math.abs(categoryShare.sum), { currency: categoryShare.currency })}
        </span>
      {:else if currencyRate && !zeroShare}
        <span class="other-money-value">
          {formatMoney((amountOverride ?? transaction.amount) * rate, { currency: otherCurrency })}
        </span>
      {/if}
      {#if amountOverride !== null && amountOverride !== transaction.amount && !transaction.linkedTransaction}<span
          class="other-money-value wallet-payment-total"
          ><span>{$translate('wallets.total_payment')}:</span>
          {formatMoney(transaction.amount, {
            currency: transaction.account.currency,
          })}</span
        >{/if}
    </div>
  </button>
</li>

<style>
  li {
    list-style: none;
  }
  button {
    padding: 0;
    font-size: 1rem;
    border-radius: 1rem;
    background: transparent;
    color: var(--primary-text-color);
    cursor: pointer;
    border: none;
    width: 100%;
  }
  button.selected {
    background: var(--hover-background-color);
    box-shadow: 0 0 0 0.5rem var(--hover-background-color);
  }
  @media (hover: hover) {
    button.interactive:hover {
      opacity: 0.9;
    }
    button.interactive:focus-visible {
      outline: 2px solid var(--active-color);
      outline-offset: 2px;
    }
    button.interactive:hover .icon,
    button.interactive:hover .text,
    button.interactive:hover .tags,
    button.interactive:hover .amount {
      color: var(--active-color);
    }
  }
  .header {
    font-weight: 500;
  }
  .deleted {
    opacity: 0.5;
    text-decoration: line-through;
  }
  .icon {
    border-radius: 100%;
    background-color: var(--header-background-color);
    position: relative;
  }
  .wallet-ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    mask-image: radial-gradient(farthest-side, transparent calc(100% - 3px), black calc(100% - 2px));
    pointer-events: none;
  }
  .operation-icons {
    position: absolute;
    bottom: -0.125rem;
    right: -0.125rem;
    display: flex;
    align-items: center;
    gap: 0.125rem;
    color: var(--secondary-text-color);
  }
  .repeating-icon,
  .location-icon,
  .purchase-items-icon,
  .verification-icon {
    display: flex;
    border-radius: 50%;
    background: var(--background-color);
    outline: 1px solid var(--background-color);
  }
  .verification-icon {
    position: absolute;
    top: 0;
    right: 0;
    color: var(--orange-color);
  }
  .operation-icons.combined {
    gap: 0;
    border-radius: 1rem;
    background: var(--background-color);
    outline: 1px solid var(--background-color);
  }
  .combined .location-icon,
  .combined .purchase-items-icon {
    border-radius: 0;
    background: transparent;
    outline: none;
  }
  .combined .location-icon {
    position: relative;
    z-index: 1;
    margin-right: -0.4375rem;
  }
  .combined .location-icon :global(svg) {
    overflow: visible;
    stroke: var(--background-color);
    stroke-width: 4;
    stroke-linejoin: round;
    paint-order: stroke fill;
  }
  .text {
    gap: 0.125rem;
    overflow: hidden;
    text-align: left;
  }
  .small-text {
    font-size: 0.9rem;
  }
  .metadata-separator {
    margin-inline: 0.25em;
    flex-shrink: 0;
  }
  .debt-symbol,
  .participants-symbol {
    display: inline-flex;
    vertical-align: -0.15rem;
  }
  .metadata {
    display: block;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.85rem;
    color: var(--secondary-text-color);
  }
  .metadata.shared {
    display: flex;
    align-items: center;
    width: 100%;
    min-width: 0;
  }
  .metadata.shared .place-name {
    min-width: 0;
  }
  .metadata.shared .debt-info,
  .metadata.shared .tags {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .metadata.shared .debt-info {
    flex: 0 1 auto;
  }
  .metadata.shared .tags {
    flex: 0 2 auto;
  }
  .metadata.shared > span + .tags {
    margin-inline-start: 0.25em;
  }
  .participants-symbol {
    align-items: center;
    gap: 0.25em;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .tag:not(:last-child)::after {
    content: ' ';
  }
  .source,
  .comment,
  .place-name,
  .destination {
    text-overflow: ellipsis;
    white-space: nowrap;
    overflow: hidden;
    max-width: 100%;
  }
  .amount {
    white-space: nowrap;
  }
  .category-share {
    flex-shrink: 0;
    max-width: 50%;
  }
  .other-money-value {
    text-align: right;
    opacity: 0.8;
    font-size: 0.75rem;
    color: var(--secondary-text-color);
  }
  .wallet-payment-total {
    inline-size: min-content;
    min-inline-size: 100%;
  }
  .wallet-payment-total > span {
    white-space: nowrap;
  }
  .incoming {
    color: var(--green-color);
  }
  .outgoing {
    color: var(--red-color);
  }
</style>
