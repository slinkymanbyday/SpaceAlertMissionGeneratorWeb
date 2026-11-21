<script lang="ts">
  // Two native range inputs on one track: a minimum and a maximum.
  let {
    label,
    value = $bindable(),
    min,
    max,
    hint,
  }: {
    label: string;
    value: [number, number];
    min: number;
    max: number;
    hint?: string;
  } = $props();

  const id = $props.id();
  const pct = (v: number) => ((v - min) / (max - min)) * 100;

  function setLow(e: Event) {
    const v = Number((e.currentTarget as HTMLInputElement).value);
    value = [Math.min(v, value[1]), value[1]];
    (e.currentTarget as HTMLInputElement).value = String(value[0]);
  }
  function setHigh(e: Event) {
    const v = Number((e.currentTarget as HTMLInputElement).value);
    value = [value[0], Math.max(v, value[0])];
    (e.currentTarget as HTMLInputElement).value = String(value[1]);
  }
</script>

<fieldset class="field" aria-describedby={hint ? `${id}-hint` : undefined}>
  <div class="head">
    <legend>{label}</legend>
    <output>{value[0] === value[1] ? value[0] : `${value[0]} – ${value[1]}`}</output>
  </div>
  <div class="track" style:--lo="{pct(value[0])}%" style:--hi="{pct(value[1])}%">
    <input type="range" {min} {max} step="1" value={value[0]} oninput={setLow} aria-label="{label} minimum" />
    <input type="range" {min} {max} step="1" value={value[1]} oninput={setHigh} aria-label="{label} maximum" />
  </div>
  {#if hint}<p class="hint" id="{id}-hint">{hint}</p>{/if}
</fieldset>

<style>
  .field {
    border: 0;
    margin: 0;
    padding: 6px 0;
    min-width: 0;
  }
  .head {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 4px;
  }
  legend {
    float: left;
    padding: 0;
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

  .track {
    position: relative;
    height: 32px;
  }
  .track::before {
    content: '';
    position: absolute;
    left: 12px;
    right: 12px;
    top: 13px;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(
      to right,
      var(--border) var(--lo),
      var(--accent) var(--lo),
      var(--accent) var(--hi),
      var(--border) var(--hi)
    );
  }
  input[type='range'] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 32px;
    margin: 0;
    background: transparent;
    appearance: none;
    -webkit-appearance: none;
    pointer-events: none;
  }
  input[type='range']::-webkit-slider-runnable-track {
    height: 6px;
    background: transparent;
  }
  input[type='range']::-moz-range-track {
    background: transparent;
  }
  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none;
    pointer-events: auto;
    width: 24px;
    height: 24px;
    margin-top: -9px;
    border-radius: 50%;
    background: var(--surface);
    border: 3px solid var(--accent);
    position: relative;
  }
  input[type='range']::-moz-range-thumb {
    pointer-events: auto;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--surface);
    border: 3px solid var(--accent);
  }
</style>
