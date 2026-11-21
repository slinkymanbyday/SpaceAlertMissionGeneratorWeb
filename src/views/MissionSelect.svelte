<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import { MISSION_MODE_LABELS } from '../lib/generator/missionProfile';
  import { GROUP_LABELS, missionById, missionsByGroup } from '../lib/generator/missionTypes';
  import { player } from '../lib/player/missionPlayer.svelte';
  import { formatClock } from '../lib/player/timeline';
  import { settings } from '../lib/settings.svelte';
  import { loadSelectedMission } from '../lib/startMission';
  import { href, navigate } from '../router.svelte';

  const groups = missionsByGroup().filter(([group]) => group !== 'RANDOM');
  const selected = $derived(missionById(settings.missionId));

  const range = (r: [number, number]) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);

  function start() {
    if (player.isActive && !confirm('Abandon the mission in progress and start a new one?')) return;
    loadSelectedMission(settings);
    // started inside the click, so the browser allows audio
    void player.play();
    navigate('play');
  }
</script>

<div class="page">
  <header class="intro">
    <h1 class="page-title">Choose a mission</h1>
    <p>Generate a random mission, or play one from the rule book and the Double Action expansion.</p>
  </header>

  <label class="random card" class:selected={settings.missionId === 'random'}>
    <input type="radio" name="mission" value="random" bind:group={settings.missionId} />
    <span class="random-icon"><Icon name="dice" size={28} /></span>
    <span class="random-body">
      <span class="random-title">Random mission</span>
      <span class="random-summary">
        {MISSION_MODE_LABELS[settings.mode]} · threat {settings.threatLevel} · ~{formatClock(settings.missionLength)} ·
        {range(settings.incomingData)} incoming data · {range(settings.dataTransfers)} data transfers
      </span>
    </span>
    <a class="btn btn-ghost adjust" href={href('settings')}>
      <Icon name="sliders" />
      <span>Adjust</span>
    </a>
  </label>

  <div class="groups">
    {#each groups as [group, missions] (group)}
      <section class="group">
        <h2 class="section-label">{GROUP_LABELS[group]}</h2>
        <div class="choices">
          {#each missions as mission (mission.id)}
            <label class="choice" class:selected={settings.missionId === mission.id}>
              <input type="radio" name="mission" value={mission.id} bind:group={settings.missionId} />
              <span>{mission.shortName}</span>
            </label>
          {/each}
        </div>
      </section>
    {/each}
  </div>
</div>

<div class="dock">
  <div class="dock-inner">
    <div class="dock-label">
      <span class="section-label">Selected</span>
      <strong>{selected.name}</strong>
    </div>
    <button class="btn btn-primary start" type="button" onclick={start}>
      <Icon name="play" />
      Start mission
    </button>
  </div>
</div>

<style>
  .intro p {
    margin: 6px 0 20px;
    color: var(--muted);
    max-width: 60ch;
  }

  input[type='radio'] {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  .random {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px;
    cursor: pointer;
    border-width: 2px;
    transition: border-color 0.15s;
  }
  .random.selected {
    border-color: var(--accent);
  }
  .random:has(input:focus-visible),
  .choice:has(input:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
  .random-icon {
    flex: none;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    border-radius: 12px;
    background: var(--surface-2);
    color: var(--accent);
  }
  .random-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }
  .random-title {
    font-size: 1.125rem;
    font-weight: 700;
  }
  .random-summary {
    color: var(--muted);
    font-size: 0.9rem;
  }
  .adjust {
    flex: none;
  }

  .groups {
    display: grid;
    gap: 24px;
    margin-top: 28px;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  }
  .group h2 {
    margin-bottom: 10px;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
    gap: 8px;
  }
  .choice {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 6px 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface);
    text-align: center;
    font-weight: 600;
    font-size: 0.95rem;
    cursor: pointer;
    transition: border-color 0.15s, background-color 0.15s;
  }
  .choice:hover {
    background: var(--surface-2);
  }
  .choice.selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent) inset;
    color: var(--accent);
  }

  .dock {
    position: sticky;
    bottom: 0;
    z-index: 5;
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border-top: 1px solid var(--border);
    padding-bottom: env(safe-area-inset-bottom);
  }
  .dock-inner {
    max-width: 1080px;
    margin: 0 auto;
    padding: 12px var(--gutter);
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .dock-label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }
  .dock-label strong {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .start {
    flex: none;
    min-height: 52px;
    padding: 0 24px;
    font-size: 1.05rem;
  }

  @media (max-width: 480px) {
    .random {
      flex-wrap: wrap;
    }
    .random-body {
      flex-basis: calc(100% - 58px);
    }
    .adjust {
      margin-left: auto;
      min-height: 36px;
    }
    .random-icon {
      width: 44px;
      height: 44px;
    }
  }
</style>
