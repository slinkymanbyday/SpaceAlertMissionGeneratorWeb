<script lang="ts">
  let {
    label,
    value = $bindable(),
    min,
    max,
    step = 1,
    format = (v: number) => String(v),
    hint,
  }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    format?: (v: number) => string;
    hint?: string;
  } = $props();

  const id = $props.id();
  const fill = $derived(((value - min) / (max - min)) * 100);
</script>

<div class="field">
  <div class="head">
    <label for={id}>{label}</label>
    <output for={id}>{format(value)}</output>
  </div>
  <input {id} type="range" {min} {max} {step} bind:value style:--fill="{fill}%" aria-describedby={hint ? `${id}-hint` : undefined} />
  {#if hint}<p class="hint" id="{id}-hint">{hint}</p>{/if}
</div>

<style>
  .field {
    padding: 6px 0;
  }
  .head {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 4px;
  }
  label {
    font-weight: 500;
  }
  output {
    font-family: var(--mono);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .hint {
    margin: 2px 0 0;
    font-size: 0.85rem;
    color: var(--muted);
  }

  input[type='range'] {
    --track: var(--border);
    width: 100%;
    height: 32px;
    margin: 0;
    background: transparent;
    appearance: none;
    -webkit-appearance: none;
    touch-action: pan-y;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(to right, var(--accent) var(--fill), var(--track) var(--fill));
  }
  input[type='range']::-moz-range-track {
    height: 6px;
    border-radius: 3px;
    background: var(--track);
  }
  input[type='range']::-moz-range-progress {
    height: 6px;
    border-radius: 3px;
    background: var(--accent);
  }
  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 24px;
    height: 24px;
    margin-top: -9px;
    border-radius: 50%;
    background: var(--surface);
    border: 3px solid var(--accent);
  }
  input[type='range']::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--surface);
    border: 3px solid var(--accent);
  }
</style>
