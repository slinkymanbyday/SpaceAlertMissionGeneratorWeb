<script lang="ts">
  import RangeSlider from '../components/RangeSlider.svelte';
  import Segmented from '../components/Segmented.svelte';
  import Slider from '../components/Slider.svelte';
  import Toggle from '../components/Toggle.svelte';
  import { MISSION_MODE_LABELS, MISSION_MODES, maxThreatLevel, type MissionMode } from '../lib/generator/missionProfile';
  import { formatClock } from '../lib/player/timeline';
  import { applyMode, LIMITS, settings, type Theme } from '../lib/settings.svelte';

  const modeOptions = MISSION_MODES.map((m) => ({ value: m, label: MISSION_MODE_LABELS[m] }));
  const playerOptions = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }));
  const themeOptions: { value: Theme; label: string }[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  const maxThreat = $derived(maxThreatLevel(settings.mode));
  // single action tops out lower than double action
  $effect(() => {
    if (settings.threatLevel > maxThreat) settings.threatLevel = maxThreat;
  });

  const unconfirmedHint = $derived(
    settings.resolveUnconfirmed
      ? settings.players === 5
        ? 'With 5 players, unconfirmed reports are played as normal threats.'
        : `With ${settings.players} player${settings.players === 1 ? '' : 's'}, unconfirmed reports are left out.`
      : 'Unconfirmed reports are announced; handle them with the threat cards.',
  );
</script>

<div class="page">
  <h1 class="page-title">Settings</h1>
  <p class="lead">Saved on this device. Changes apply to the next mission you start.</p>

  <div class="sections">
    <section class="card section">
      <h2 class="section-label">Every mission</h2>
      <Toggle label="Resolve unconfirmed reports" bind:checked={settings.resolveUnconfirmed} hint={unconfirmedHint} />
      {#if settings.resolveUnconfirmed}
        <Segmented label="Players" options={playerOptions} value={settings.players} onchange={(v) => (settings.players = v)} />
      {/if}
      <hr />
      <Toggle label="Compress time" bind:checked={settings.compressTime} hint="Remove the gaps between events, for a short, intense run." />
      <Toggle label="Log colours" bind:checked={settings.logColors} hint="Colour log entries by event type and zone." />
      <hr />
      <Segmented label="Appearance" options={themeOptions} value={settings.theme} onchange={(v) => (settings.theme = v)} />
    </section>

    <section class="card section">
      <h2 class="section-label">Random missions</h2>
      <Segmented
        label="Mission style"
        options={modeOptions}
        value={settings.mode}
        onchange={(v: MissionMode) => applyMode(v)}
      />
      <p class="hint">Picking a style fills in its usual values below. Double Action styles need the New Frontier expansion's double action cards.</p>
      <Slider
        label="Mission length"
        bind:value={settings.missionLength}
        min={LIMITS.missionLength[0]}
        max={LIMITS.missionLength[1]}
        step={LIMITS.missionLengthStep}
        format={(v) => formatClock(v)}
      />
      <Slider
        label="Threat difficulty"
        bind:value={settings.threatLevel}
        min={1}
        max={maxThreat}
        hint="Total threat for 5 players: normal threats count 1, serious threats 2."
      />
      <RangeSlider label="Incoming data" bind:value={settings.incomingData} min={LIMITS.incomingData[0]} max={LIMITS.incomingData[1]} />
      <RangeSlider
        label="Data transfers"
        bind:value={settings.dataTransfers}
        min={LIMITS.dataTransfers[0]}
        max={LIMITS.dataTransfers[1]}
        hint="3–4 suggested for Standard, 5–7 for Double Action."
      />
      <button class="btn btn-ghost btn-block reset" type="button" onclick={() => applyMode(settings.mode)}>Reset to defaults</button>
    </section>
  </div>
</div>

<style>
  .lead {
    margin: 6px 0 20px;
    color: var(--muted);
  }
  .sections {
    display: grid;
    gap: 20px;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
    align-items: start;
  }
  .section {
    padding: 18px 20px;
  }
  .section h2 {
    margin-bottom: 6px;
  }
  hr {
    border: 0;
    border-top: 1px solid var(--border);
    margin: 10px 0;
  }
  .hint {
    margin: 0 0 8px;
    font-size: 0.85rem;
    color: var(--muted);
  }
  .reset {
    margin-top: 10px;
  }
</style>
