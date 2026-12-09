<script lang="ts">
  import { tick, type Component } from 'svelte';

  import Portal from '@ya-erm/svelte-ui/Portal';

  import Layout from './Layout.svelte';
  import { subScreenHistory } from './subScreenHistory';

  /**
   * Nested screen opened on top of the current page.
   * On mobile it takes the whole screen, on wide screens it is shown as a centered panel.
   */
  export let visible: boolean;
  export let title: string;
  export let onBack: VoidFunction;
  export let rightSlot: Component | null = null;
  export let rightSlotProps: Record<string, unknown> = {};
  export let testId: string = 'Portal';
  /** Panel width on wide screens */
  export let width: string = '40rem';
  /** Disable when the caller already opens this screen through route navigation. */
  export let manageHistory = true;
  export let focusOnOpen = false;

  function focusScreen(element: HTMLElement, enabled: boolean) {
    if (enabled) void tick().then(() => element.focus({ preventScroll: true }));
  }

  const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onBack();
    }
  };
</script>

<Portal {visible} {testId}>
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div
    class="sub-screen"
    style:--panel-width={width}
    tabindex={focusOnOpen ? -1 : undefined}
    on:keydown={handleKeydown}
    use:subScreenHistory={manageHistory ? onBack : null}
    use:focusScreen={focusOnOpen}
  >
    <Layout {title} {onBack} {rightSlot} {rightSlotProps} hideMenu panel>
      <slot />
    </Layout>
  </div>
</Portal>

<style>
  /* iOS pins page headers at z-index 10. Nested screens must cover that header. */
  :global(dialog.portal):has(> .sub-screen) {
    z-index: 20;
  }
  .sub-screen {
    height: 100%;
  }
  @media (min-width: 768px) {
    .sub-screen {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2rem;
      background: rgba(0, 0, 0, 0.3);
    }
    :global(body.dark-mode) .sub-screen {
      background: rgba(0, 0, 0, 0.7);
    }
  }
</style>
