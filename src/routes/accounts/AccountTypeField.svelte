<script lang="ts">
  import Icon from '@ya-erm/svelte-ui/Icon';
  import { accountTypes, type AccountType } from '#lib/data/accountProduct.js';
  import { translate } from '#lib/translate/index.js';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { accountTypeIcons } from './accountTypeIcons';

  export let value: AccountType | '';
  let picking = false;
  let trigger: HTMLButtonElement;
  const options = [...accountTypes, ''] as const;
  $: title = $translate('accounts.type');
  $: selectedLabel = value ? $translate(`accounts.type.${value}`) : $translate('accounts.unspecified');

  function close() {
    picking = false;
    trigger.focus({ preventScroll: true });
  }
</script>

<div class="field">
  <span>{title}</span>
  <button
    type="button"
    bind:this={trigger}
    class="type-picker"
    class:filled={!!value}
    data-testId="AccountTypeField"
    aria-label={`${title}: ${selectedLabel}`}
    aria-haspopup="dialog"
    aria-expanded={picking}
    on:click={() => (picking = true)}
  >
    {#if value}<Icon name={accountTypeIcons[value]} size={1.125} />{/if}
    <span class="value">{selectedLabel}</span>
    <Icon name="mdi:chevron-right" size={1.2} />
  </button>
</div>

{#if picking}
  <SubScreen visible {title} onBack={close} testId="AccountTypePortal" width="26rem" focusOnOpen>
    <div class="options">
      {#each options as option (option)}
        <button
          type="button"
          class="option"
          data-testId="AccountTypeOption"
          data-type={option}
          aria-pressed={option === value}
          on:click={() => {
            value = option;
            close();
          }}
        >
          <span class="symbol" aria-hidden="true">
            <Icon name={option ? accountTypeIcons[option] : 'mdi:close-circle-outline'} size={1.4} />
          </span>
          <span class="value"
            >{option ? $translate(`accounts.type.${option}`) : $translate('accounts.unspecified')}</span
          >
          {#if option === value}<Icon name="mdi:check" size={1.25} />{/if}
        </button>
      {/each}
    </div>
  </SubScreen>
{/if}

<style>
  .field {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }
  button {
    display: flex;
    align-items: center;
    width: 100%;
    font: inherit;
    text-align: start;
    color: var(--primary-text-color);
    background: var(--header-background-color);
    border: 0;
    cursor: pointer;
  }
  .type-picker {
    flex-grow: 1;
    gap: 0.25rem;
    padding: 0.45rem 0.5rem;
    min-height: 2.75rem;
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
  }
  .type-picker.filled {
    padding-inline: 0.375rem 0.25rem;
  }
  .value {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .options {
    margin: 1rem;
    border-radius: 0.75rem;
    overflow: hidden;
  }
  .option {
    min-height: 3.25rem;
    padding: 0.5rem 0.875rem;
    gap: 0.75rem;
  }
  .option + .option {
    border-top: 1px solid var(--border-color);
  }
  .symbol {
    display: flex;
    color: var(--secondary-text-color);
  }
  .option[aria-pressed='true'],
  .option[aria-pressed='true'] .symbol {
    color: var(--active-color);
  }
  .option:active {
    background: var(--hover-background-color);
  }
  @media (hover: hover) {
    .option:hover {
      background: var(--hover-background-color);
    }
  }
  button:focus-visible {
    outline: 2px solid var(--active-color);
    outline-offset: -2px;
  }
  :global(.sub-screen:focus):has(.options) {
    outline: none;
  }
</style>
