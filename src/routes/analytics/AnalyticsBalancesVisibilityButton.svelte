<script lang="ts">
  import { accountsStore, settingsStore } from '#lib/data/index.js';
  import { localAccountBalancesHidden } from '#lib/accountBalanceVisibility.js';
  import HeaderButton from '#lib/ui/layout/HeaderButton.svelte';
  import { translate } from '#lib/translate/index.js';
  import { hasHiddenBalanceAccount } from '#lib/utils/index.js';
  import { analyticsBalancesVisibilityMode } from './store';

  export let triState = false;

  $: hasHiddenBalances = hasHiddenBalanceAccount($settingsStore, $accountsStore, $localAccountBalancesHidden);
  $: hasPartiallyHiddenBalances =
    triState &&
    !$settingsStore.hideBalances &&
    hasHiddenBalanceAccount(null, $accountsStore, $localAccountBalancesHidden);

  $: if (!hasHiddenBalances && $analyticsBalancesVisibilityMode === 'show') {
    analyticsBalancesVisibilityMode.set('auto');
  }
  $: if (hasHiddenBalances && !hasPartiallyHiddenBalances && $analyticsBalancesVisibilityMode === 'hide') {
    analyticsBalancesVisibilityMode.set('auto');
  }

  $: isPartiallyHidden = hasPartiallyHiddenBalances && $analyticsBalancesVisibilityMode === 'auto';

  $: icon = isPartiallyHidden
    ? 'mdi:eye-lock-outline'
    : hasHiddenBalances
      ? $analyticsBalancesVisibilityMode === 'show'
        ? 'mdi:eye-outline'
        : 'mdi:eye-off-outline'
      : $analyticsBalancesVisibilityMode === 'hide'
        ? 'mdi:eye-off-outline'
        : 'mdi:eye-outline';

  $: label = $translate(
    hasPartiallyHiddenBalances && $analyticsBalancesVisibilityMode === 'show'
      ? 'analytics.restore_privacy'
      : icon === 'mdi:eye-off-outline'
        ? 'privacy.show_balances'
        : 'privacy.hide_balances',
  );

  const handleClick = () => {
    if (hasHiddenBalances) {
      if (hasPartiallyHiddenBalances) {
        if ($analyticsBalancesVisibilityMode === 'auto') {
          analyticsBalancesVisibilityMode.set('hide');
        } else if ($analyticsBalancesVisibilityMode === 'hide') {
          analyticsBalancesVisibilityMode.set('show');
        } else {
          analyticsBalancesVisibilityMode.set('auto');
        }
      } else {
        analyticsBalancesVisibilityMode.update((value) => (value === 'show' ? 'auto' : 'show'));
      }
      return;
    }

    analyticsBalancesVisibilityMode.update((value) => (value === 'hide' ? 'auto' : 'hide'));
  };
</script>

<slot {icon} {label} {handleClick}><HeaderButton {icon} {label} onClick={handleClick} /></slot>
