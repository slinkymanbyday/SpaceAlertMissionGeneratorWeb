<script lang="ts">
  import Icon from './components/Icon.svelte';
  import { player } from './lib/player/missionPlayer.svelte';
  import { formatClock } from './lib/player/timeline';
  import { saveSettings, settings } from './lib/settings.svelte';
  import { href, router, type Route } from './router.svelte';
  import MissionSelect from './views/MissionSelect.svelte';
  import Play from './views/Play.svelte';
  import Settings from './views/Settings.svelte';

  const tabs: { route: Route; label: string }[] = [
    { route: 'missions', label: 'Missions' },
    { route: 'play', label: 'Play' },
    { route: 'settings', label: 'Settings' },
  ];

  $effect(() => saveSettings($state.snapshot(settings)));

  $effect(() => {
    if (settings.theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = settings.theme;
  });

  const missionRunning = $derived(player.status === 'playing' || player.status === 'paused');
</script>

<header class="header">
  <div class="header-inner">
    <a class="brand" href={href('missions')}>
      <span class="logo"><Icon name="radar" size={22} /></span>
      <span class="brand-text">Mission Generator</span>
    </a>
    <nav aria-label="Main">
      {#each tabs as tab (tab.route)}
        <a href={href(tab.route)} class:active={router.route === tab.route} aria-current={router.route === tab.route ? 'page' : undefined}>
          {tab.label}
          {#if tab.route === 'play' && missionRunning && router.route !== 'play'}
            <span class="live" class:paused={player.status === 'paused'}>{formatClock(player.clock)}</span>
          {/if}
        </a>
      {/each}
    </nav>
  </div>
</header>

<main>
  {#if router.route === 'play'}
    <Play />
  {:else if router.route === 'settings'}
    <Settings />
  {:else}
    <MissionSelect />
  {/if}
</main>

<style>
  :global(:root) {
    --header-h: 56px;
  }
  .header {
    position: sticky;
    top: 0;
    z-index: 10;
    height: var(--header-h);
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    padding-top: env(safe-area-inset-top);
    box-sizing: content-box;
  }
  .header-inner {
    max-width: 1180px;
    height: 100%;
    margin: 0 auto;
    padding: 0 var(--gutter);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    text-decoration: none;
    font-weight: 800;
    letter-spacing: -0.01em;
    min-width: 0;
  }
  .logo {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 9px;
    background: var(--accent);
    color: #fff;
    flex: none;
  }
  nav {
    display: flex;
    gap: 2px;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    text-decoration: none;
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--muted);
  }
  nav a:hover {
    color: var(--text);
    background: var(--surface-2);
  }
  nav a.active {
    color: var(--text);
    background: var(--surface-2);
    box-shadow: inset 0 -2px 0 var(--accent);
  }
  .live {
    font-family: var(--mono);
    font-size: 0.75rem;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--accent);
    color: #fff;
  }
  .live.paused {
    background: var(--muted);
  }

  @media (max-width: 560px) {
    .brand-text {
      display: none;
    }
    nav a {
      padding: 0 10px;
    }
  }
</style>
