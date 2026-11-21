<script lang="ts">
  let { label, checked = $bindable(), hint }: { label: string; checked: boolean; hint?: string } = $props();
  const id = $props.id();
</script>

<div class="row">
  <div class="labels">
    <label for={id}>{label}</label>
    {#if hint}<p class="hint" id="{id}-hint">{hint}</p>{/if}
  </div>
  <input {id} type="checkbox" role="switch" bind:checked aria-describedby={hint ? `${id}-hint` : undefined} />
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 8px 0;
  }
  label {
    font-weight: 500;
    cursor: pointer;
  }
  .hint {
    margin: 2px 0 0;
    font-size: 0.85rem;
    color: var(--muted);
  }
  input {
    flex: none;
    appearance: none;
    -webkit-appearance: none;
    width: 48px;
    height: 28px;
    margin: 0;
    border-radius: 14px;
    background: var(--border);
    position: relative;
    cursor: pointer;
    transition: background-color 0.15s;
  }
  input::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.3);
    transition: transform 0.15s;
  }
  input:checked {
    background: var(--accent);
  }
  input:checked::after {
    transform: translateX(20px);
  }
</style>
