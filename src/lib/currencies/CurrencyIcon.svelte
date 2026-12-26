<script lang="ts" module>
  import { addCollection, getIcon } from '@iconify/svelte';

  let circleFlagsLoaded: Promise<boolean> | undefined;
  let cryptoIconsLoaded: Promise<boolean> | undefined;

  function loadCircleFlags() {
    return (circleFlagsLoaded ??= import('@iconify-json/circle-flags/icons.json')
      .then(({ default: collection }) => addCollection(collection))
      .catch(() => false));
  }

  function loadCryptoIcons() {
    return (cryptoIconsLoaded ??= import('./icons/crypto.json')
      .then(({ default: collection }) => addCollection(collection))
      .catch(() => false));
  }
</script>

<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { currencyAppearance, type CurrencyAppearance } from './directory.js';
  import { customCurrencies } from './preferences.js';

  export let code = '';
  export let appearance: CurrencyAppearance | undefined = undefined;
  export let size = 1.25;
  export let placeholderIcon: string | undefined = undefined;

  let flagsReady = false;
  let cryptoReady = false;

  type IconNames = { flag: string; token: string | false };

  function preloadIcons(_element: HTMLElement, names: IconNames) {
    function update({ flag, token }: IconNames) {
      if (flag && !flagsReady) void loadCircleFlags().then((loaded) => (flagsReady = loaded));
      if (token && !cryptoReady) void loadCryptoIcons().then((loaded) => (cryptoReady = loaded));
    }

    update(names);
    return { update };
  }

  $: display =
    appearance ??
    currencyAppearance(
      code,
      $customCurrencies.find((item) => item.code === code),
    );
  $: flagIcon = display.flag && `circle-flags:${display.flag}`;
  $: tokenIcon = display.crypto && `token-branded:${code.toLowerCase()}`;
</script>

<span
  class="currency-icon"
  class:filled={!!code}
  class:placeholder={!code && !!placeholderIcon}
  aria-hidden="true"
  style:--currency-icon-size={`${size}rem`}
  use:preloadIcons={{ flag: flagIcon, token: tokenIcon }}
>
  {#if flagsReady && flagIcon && getIcon(flagIcon)}
    <span data-testId="CurrencyFlag"><Icon name={flagIcon} {size} /></span>
  {:else if cryptoReady && tokenIcon && getIcon(tokenIcon)}
    <span data-testId="CryptoCurrencyIcon"><Icon name={tokenIcon} {size} /></span>
  {:else}
    <Icon
      name={code ? (display.crypto ? 'mdi:circle-multiple-outline' : 'mdi:cash') : (placeholderIcon ?? 'mdi:magnify')}
      size={code || placeholderIcon ? size * 0.7 : size}
    />
  {/if}
</span>

<style>
  .currency-icon {
    display: inline-grid;
    flex: none;
    width: var(--currency-icon-size);
    height: var(--currency-icon-size);
    place-items: center;
    border-radius: 50%;
    overflow: hidden;
    vertical-align: middle;
  }
  .currency-icon > span {
    display: flex;
  }
  .filled {
    background: var(--background-color);
  }
  .placeholder {
    background: var(--border-color);
    color: var(--primary-text-color);
  }
</style>
