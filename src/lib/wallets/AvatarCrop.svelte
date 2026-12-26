<script lang="ts">
  import { onDestroy } from 'svelte';
  import Button from '@ya-erm/svelte-ui/Button';
  import { showErrorToast } from '@ya-erm/svelte-ui/toasts';
  import { translate } from '#lib/translate/index.js';
  import SubScreen from '#lib/ui/layout/SubScreen.svelte';
  import { AVATAR_SIZE } from './avatarImage';
  export let image: HTMLImageElement;
  export let background: string;
  export let onClose: () => void;
  export let onApply: (blob: Blob) => void;
  let canvas: HTMLCanvasElement;
  let zoom = 1;
  let x = image.naturalWidth / 2;
  let y = image.naturalHeight / 2;
  let pointer: number | undefined;
  let previousX = 0,
    previousY = 0;
  let busy = false;
  let closed = false;
  onDestroy(() => {
    closed = true;
  });
  $: size = Math.min(image.naturalWidth, image.naturalHeight) / zoom;
  function draw(side: number, cx: number, cy: number) {
    x = Math.max(side / 2, Math.min(image.naturalWidth - side / 2, cx));
    y = Math.max(side / 2, Math.min(image.naturalHeight - side / 2, cy));
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, x - side / 2, y - side / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  }
  $: if (canvas) draw(size, x, y);
  function start(e: PointerEvent) {
    if (pointer !== undefined || busy) return;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    previousX = e.clientX;
    previousY = e.clientY;
  }
  function move(e: PointerEvent) {
    if (pointer !== e.pointerId) return;
    const scale = size / canvas.getBoundingClientRect().width;
    x -= (e.clientX - previousX) * scale;
    y -= (e.clientY - previousY) * scale;
    previousX = e.clientX;
    previousY = e.clientY;
  }
  function key(e: KeyboardEvent) {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    x += ((Number(e.key === 'ArrowLeft') - Number(e.key === 'ArrowRight')) * size) / 40;
    y += ((Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')) * size) / 40;
  }
  function apply() {
    busy = true;
    canvas.toBlob((blob) => {
      if (closed) return;
      busy = false;
      if (blob) onApply(blob);
      else showErrorToast($translate('wallets.avatar_invalid_image'));
    }, 'image/png');
  }
</script>

<SubScreen visible title={$translate('wallets.avatar_crop')} onBack={onClose} testId="AvatarCrop">
  <div class="crop p-1 flex-col gap-1">
    <div class="frame" style:background>
      <canvas
        bind:this={canvas}
        width={AVATAR_SIZE}
        height={AVATAR_SIZE}
        aria-label={$translate('wallets.avatar_move')}
        tabindex="0"
        on:keydown={key}
        on:pointerdown={start}
        on:pointermove={move}
        on:lostpointercapture={() => (pointer = undefined)}
      ></canvas>
    </div>
    <div class="caption">{$translate('wallets.avatar_move')}</div>
    <label
      >{$translate('wallets.avatar_zoom')}<input type="range" min="1" max="5" step="0.01" bind:value={zoom} /></label
    >
    <Button text={$translate('common.apply')} testId="ApplyCrop" disabled={busy} onClick={apply} />
  </div>
</SubScreen>

<style>
  .crop {
    max-width: 28rem;
    margin: auto;
    text-align: center;
  }
  .frame {
    position: relative;
    overflow: hidden;
    border-radius: 1rem;
    width: min(100%, 52dvh);
    margin: auto;
  }
  .frame::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    border: 2px solid white;
    box-shadow: 0 0 0 30rem #0009;
    pointer-events: none;
  }
  canvas {
    display: block;
    width: 100%;
    touch-action: none;
    cursor: grab;
  }
  canvas:active {
    cursor: grabbing;
  }
  label {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  input {
    flex: 1;
    min-width: 0;
    accent-color: var(--active-color);
    height: 2.75rem;
  }
</style>
