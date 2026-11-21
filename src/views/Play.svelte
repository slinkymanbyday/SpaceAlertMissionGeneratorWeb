<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import LogEntry from '../components/LogEntry.svelte';
  import { player, type LoadedMission } from '../lib/player/missionPlayer.svelte';
  import { formatClock } from '../lib/player/timeline';
  import { settings } from '../lib/settings.svelte';
  import { href } from '../router.svelte';

  let logEl: HTMLOListElement | undefined = $state();
  let panelEl: HTMLElement | undefined = $state();

  // "Dump log" shows every line of the mission up front (spoilers), like the
  // app's "Dump Mission Tree" option. It applies to the mission it was opened
  // for, so loading another mission goes back to the live log.
  let dumpedFor = $state.raw<LoadedMission | null>(null);
  const dumped = $derived(dumpedFor !== null && dumpedFor === player.mission);
  const entries = $derived(dumped ? player.fullLog : player.log);

  function toggleDump() {
    dumpedFor = dumped ? null : player.mission;
    void tick().then(() => {
      if (dumped) panelEl?.scrollTo({ top: 0 });
      else logEl?.lastElementChild?.scrollIntoView({ block: 'end' });
    });
  }

  // keep the newest entry in view
  $effect(() => {
    void player.log.length;
    if (dumped) return;
    void tick().then(() => logEl?.lastElementChild?.scrollIntoView({ block: 'end', behavior: 'smooth' }));
  });

  const statusText = $derived(
    {
      empty: '',
      ready: 'Ready',
      loading: `Loading audio ${Math.round(player.loadProgress * 100)}%`,
      playing: 'Mission in progress',
      paused: 'Paused',
      finished: 'Mission complete',
      error: 'Audio could not be loaded',
    }[player.status],
  );
  const progress = $derived(player.duration ? Math.min(1, player.clock / player.duration) : 0);
  const playing = $derived(player.status === 'playing');

  function onKey(e: KeyboardEvent) {
    if (e.code !== 'Space' || !player.mission) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, a, select, textarea')) return;
    e.preventDefault();
    void player.toggle();
  }
</script>

<svelte:window onkeydown={onKey} />

{#if !player.mission}
  <div class="page empty">
    <div class="card empty-card">
      <Icon name="radar" size={40} />
      <h1>No mission loaded</h1>
      <p>Pick a mission to start the countdown.</p>
      <a class="btn btn-primary" href={href('missions')}>Choose a mission <Icon name="arrow-right" /></a>
    </div>
  </div>
{:else}
  <div class="play">
    <aside class="console">
      <div class="mission">
        <h1>{player.mission.title}</h1>
        {#if player.mission.subtitle}<p class="subtitle">{player.mission.subtitle}</p>{/if}
      </div>

      <div class="clock-block">
        <div class="clock" role="timer" aria-label="Mission time">{formatClock(player.clock)}</div>
        <div class="status" class:live={playing} aria-live="polite">
          {#if playing}<span class="dot"></span>{/if}{statusText}
        </div>
        <div class="progress" aria-hidden="true"><span style:width="{progress * 100}%"></span></div>
        {#if player.error}<p class="error">{player.error}</p>{/if}
      </div>

      <div class="controls">
        <button
          class="btn btn-ghost side"
          type="button"
          onclick={() => player.restart()}
          disabled={player.status === 'ready' || player.status === 'loading'}
          title="Restart mission"
        >
          <Icon name="restart" />
          <span>Restart</span>
        </button>
        <button
          class="btn btn-primary main"
          type="button"
          onclick={() => player.toggle()}
          disabled={player.status === 'loading'}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          <Icon name={playing ? 'pause' : 'play'} size={34} />
        </button>
        <a class="btn btn-ghost side" href={href('missions')} title="New mission">
          <Icon name="list" />
          <span>New</span>
        </a>
      </div>
    </aside>

    <section class="log-panel" aria-label="Mission log" bind:this={panelEl}>
      <div class="log-bar">
        <span class="section-label">{dumped ? 'Full mission log' : 'Mission log'}</span>
        <button class="btn btn-ghost dump" type="button" onclick={toggleDump} aria-pressed={dumped}>
          <Icon name={dumped ? 'eye-off' : 'eye'} />
          <span>{dumped ? 'Live log' : 'Dump log'}</span>
        </button>
      </div>
      <ol class="log" bind:this={logEl} aria-live={dumped ? 'off' : 'polite'} aria-relevant="additions">
        {#each entries as entry, i (i)}
          <LogEntry {entry} colors={settings.logColors} latest={!dumped && i === entries.length - 1} />
        {/each}
      </ol>
      {#if entries.length === 0}
        <p class="log-empty">Announcements appear here as they are read out.</p>
      {/if}
    </section>
  </div>
{/if}

<style>
  .empty {
    display: grid;
    place-items: center;
    min-height: 60vh;
  }
  .empty-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 32px 24px;
    text-align: center;
    max-width: 420px;
    color: var(--muted);
  }
  .empty-card h1 {
    color: var(--text);
    font-size: 1.25rem;
  }
  .empty-card p {
    margin: 0 0 12px;
  }

  /* phone: log on top, console docked at the bottom */
  .play {
    display: flex;
    flex-direction: column-reverse;
    height: calc(100dvh - var(--header-h));
  }
  .log-panel {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 12px var(--gutter);
  }
  .log-bar {
    position: sticky;
    top: -12px;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: -12px 0 8px;
    padding: 6px 0;
    background: var(--bg);
  }
  .dump {
    min-height: 36px;
    padding: 0 12px;
    font-size: 0.9rem;
  }
  .log {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .log-empty {
    color: var(--muted);
    text-align: center;
    margin-top: 24px;
  }

  .console {
    flex: none;
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      'mission clock'
      'controls controls';
    gap: 8px 16px;
    align-items: center;
    padding: 12px var(--gutter) calc(12px + env(safe-area-inset-bottom));
    background: var(--surface);
    border-top: 1px solid var(--border);
  }
  .mission {
    grid-area: mission;
    min-width: 0;
  }
  .mission h1 {
    font-size: 1.05rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .subtitle {
    margin: 2px 0 0;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .clock-block {
    grid-area: clock;
    text-align: right;
  }
  .clock {
    font-family: var(--mono);
    font-size: 2.4rem;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }
  .status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    font-size: 0.8rem;
    color: var(--muted);
  }
  .status.live {
    color: var(--accent);
    font-weight: 600;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
    animation: pulse 1.6s ease-in-out infinite;
  }
  .progress {
    display: none;
    height: 4px;
    margin-top: 12px;
    border-radius: 2px;
    background: var(--border);
    overflow: hidden;
  }
  .progress span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .error {
    color: var(--accent);
    font-size: 0.85rem;
    margin: 6px 0 0;
  }

  .controls {
    grid-area: controls;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
  }
  .main {
    width: 72px;
    height: 72px;
    padding: 0;
    border-radius: 50%;
  }
  .main :global(svg) {
    width: 34px;
    height: 34px;
  }
  .side {
    flex-direction: column;
    gap: 2px;
    min-width: 72px;
    font-size: 0.8rem;
  }
  .btn:disabled {
    opacity: 0.45;
    cursor: default;
  }

  /* wide: console on the left, log on the right */
  @media (min-width: 900px) {
    .play {
      display: grid;
      grid-template-columns: 340px 1fr;
      max-width: 1180px;
      margin: 0 auto;
      gap: 24px;
      padding: 0 var(--gutter);
    }
    .console {
      align-self: start;
      position: sticky;
      top: 20px;
      margin-top: 20px;
      grid-template-columns: 1fr;
      grid-template-areas: 'mission' 'clock' 'controls';
      gap: 24px;
      padding: 24px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
    }
    .mission h1 {
      font-size: 1.35rem;
      white-space: normal;
    }
    .clock-block {
      text-align: left;
    }
    .clock {
      font-size: 4.5rem;
    }
    .progress {
      display: block;
    }
    .log-panel {
      padding: 20px 0 40px;
    }
    .log-bar {
      top: -20px;
      margin-top: -20px;
      padding-top: 26px;
    }
  }

  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
</style>
