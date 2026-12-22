<script lang="ts">
  type Segment = { color: string; percent: number };
  export let segments: Segment[];
  export let label: string | undefined = undefined;

  function ringGradient(segments: Segment[]) {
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

<span
  class="wallet-ring"
  style:background-image={ringGradient(segments)}
  role={label ? 'img' : undefined}
  aria-label={label}
  title={label}
  data-testId="OperationWalletRing"
></span>

<style>
  .wallet-ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    mask-image: radial-gradient(farthest-side, transparent calc(100% - 3px), black calc(100% - 2px));
    pointer-events: none;
  }
</style>
