<script lang="ts">
  import Button from '@ya-erm/svelte-ui/Button';
  import { translate } from '#lib/translate/index.js';

  export let onCancel: () => void;
  export let disabled = false;
  export let cancelTestId = 'Button';
  export let cancelLabel: string | null = null;
</script>

<div class="grid-col-2 gap-1">
  <Button
    color="white"
    bordered
    {disabled}
    onClick={onCancel}
    text={cancelLabel ?? $translate('common.cancel')}
    testId={cancelTestId}
  />
  <slot />
</div>
