<script lang="ts" generics="T extends string | number">
  // A row of radio buttons styled as a segmented control.
  let {
    label,
    options,
    value,
    onchange,
    hideLabel = false,
  }: {
    label: string;
    options: readonly { value: T; label: string }[];
    value: T;
    onchange: (value: T) => void;
    hideLabel?: boolean;
  } = $props();
  const name = $props.id();
</script>

<fieldset class="field">
  <legend class:visually-hidden={hideLabel}>{label}</legend>
  <div class="segments">
    {#each options as option (option.value)}
      <label class:selected={option.value === value}>
        <input type="radio" {name} value={option.value} checked={option.value === value} onchange={() => onchange(option.value)} />
        <span>{option.label}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .field {
    border: 0;
    margin: 0;
    padding: 6px 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 6px;
    font-weight: 500;
  }
  .segments {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px solid var(--border);
  }
  label {
    flex: 1 1 0;
    min-width: 44px;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 40px;
    padding: 4px 10px;
    border-radius: 6px;
    text-align: center;
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--muted);
    cursor: pointer;
    transition: background-color 0.15s, color 0.15s;
  }
  label:hover {
    color: var(--text);
  }
  label.selected {
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow), 0 0 0 1px var(--border);
  }
  label.selected span {
    border-bottom: 2px solid var(--accent);
  }
  input {
    position: absolute;
    opacity: 0;
    inset: 0;
    margin: 0;
    cursor: pointer;
  }
  label:has(input:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
</style>
