<script lang="ts">
  import type { LogEntry } from '../lib/narration/parser';
  import { formatClock } from '../lib/player/timeline';

  let { entry, colors = true, latest = false }: { entry: LogEntry; colors?: boolean; latest?: boolean } = $props();

  // colour key for the theme tokens in app.css
  const tone = $derived.by(() => {
    switch (entry.kind) {
      case 'threat':
        return entry.threat?.internal ? 'internal' : 'external';
      case 'dataTransfer':
      case 'incomingData':
        return 'data';
      case 'whiteNoise':
      case 'whiteNoiseRestored':
        return 'noise';
      case 'intro':
        return 'intro';
      default:
        return 'announcement';
    }
  });
  const zone = $derived(entry.threat?.zone);
</script>

<li
  class="entry"
  class:colors
  class:latest
  class:intro={entry.kind === 'intro'}
  class:threat={entry.kind === 'threat'}
  class:serious={entry.threat?.serious}
  data-tone={tone}
  data-zone={zone}
>
  {#if entry.time !== undefined}
    <time class="clock">{formatClock(entry.time)}</time>
  {/if}
  <p class="text">
    {#each entry.spans as span, i (i)}
      {#if span.bold}<strong>{span.text}</strong>{:else}{span.text}{/if}
    {/each}
  </p>
</li>

<style>
  .entry {
    --tone: var(--text);
    --edge: var(--border);
    display: flex;
    align-items: baseline;
    gap: 14px;
    padding: 12px 14px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-left: 4px solid var(--edge);
    border-radius: var(--radius-sm);
    font-size: 1.125rem;
    line-height: 1.35;
    animation: arrive 0.35s ease-out;
  }

  .colors[data-tone='announcement'] {
    --tone: var(--ev-announcement);
    --edge: var(--ev-announcement);
  }
  .colors[data-tone='data'] {
    --tone: var(--ev-data);
    --edge: var(--ev-data);
  }
  .colors[data-tone='noise'] {
    --tone: var(--ev-noise);
    --edge: var(--ev-noise);
  }
  .colors[data-tone='internal'] {
    --tone: var(--ev-internal);
    --edge: var(--ev-internal);
  }
  .colors[data-tone='external'] {
    --tone: var(--ev-external);
    --edge: var(--ev-external);
  }
  .colors[data-zone='red'] {
    --edge: var(--ev-zone-red);
  }
  .colors[data-zone='white'] {
    --edge: var(--ev-zone-white);
  }
  .colors[data-zone='blue'] {
    --edge: var(--ev-zone-blue);
  }

  .clock {
    flex: none;
    min-width: 3.6rem;
    font-size: 1.125rem;
    font-family: var(--mono);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
  }
  .colors .clock {
    color: var(--ev-time);
  }
  .colors[data-zone] .clock {
    color: var(--edge);
  }
  .colors[data-tone='internal'] .clock {
    color: var(--ev-internal);
  }

  .text {
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
    color: var(--tone);
  }

  .threat {
    font-size: 1.25rem;
  }

  .latest.threat {
    box-shadow: 0 0 0 1px var(--edge) inset;
  }

  .intro {
    border-left-color: var(--ev-intro);
    border-style: dashed;
    border-left-style: solid;
    background: transparent;
    font-size: 1rem;
    font-style: italic;
  }
  .intro .text {
    color: var(--ev-intro);
  }

  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
</style>
