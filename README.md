# Space Alert Mission Generator (web)

A static web app for the [Space Alert](https://boardgamegeek.com/boardgame/38453/space-alert) board game. It generates missions and narrates them out loud (threats, incoming data, data transfers, communications breakdowns and phase changes), so the whole crew can play instead of running a soundtrack.

It is a web port of the [Space Alert Mission Generator Android app](https://github.com/slinkymanbyday/SpaceAlertMissionGenerator) (branch `feature/better-double-threats`). It has no server side: everything runs in the browser, and after the first visit it works offline and can be installed to the home screen.

## Features

- **Random missions** in three styles (Standard, Double Action Easy, Double Action), with mission length, threat difficulty, incoming data and data transfers you can tune
- **Every mission from the book**: test runs, simulations, advanced simulations, real missions, and the Double Action missions
- **Unconfirmed reports** resolved for your player count, or left for you to handle with the cards
- **Compress time** for a short, intense run with no gaps between events
- Scrolling mission log, colour-coded by event type and zone
- Keeps the screen on while playing (Screen Wake Lock API) and supports lock screen and headset play/pause (Media Session API), in browsers that have them
- Light and dark themes, phone to desktop layouts

## Development

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev       # dev server (no service worker)
npm test          # generator, narration and timing tests (vitest)
npm run check     # type check (svelte-check)
npm run build     # production build in dist/
npm run preview   # serve dist/ locally
```

`dist/` is a plain static site with relative paths. You can host it anywhere, including a sub-path such as GitHub Pages.

### Deployment

`.github/workflows/deploy.yml` type-checks, tests and builds every push and pull request, and publishes pushes to `main` to GitHub Pages. To turn it on, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** in the repository.

### Dependencies

All build-time only; the shipped site contains only the compiled app:

- `svelte`, `vite`, `@sveltejs/vite-plugin-svelte`: framework and bundler
- `typescript` (pinned to 5.x, because `svelte-check` does not support TypeScript 7 yet) and `svelte-check`: type checking
- `vitest`: tests

There is no router, UI kit, i18n or PWA library. The hash router (`src/router.svelte.ts`) and the service worker (`src/sw-template.js`, built into `dist/sw.js` by a small plugin in `vite.config.ts`) are hand-written.

## How it works

- `src/lib/generator/`: TypeScript port of the Android app's mission generator (itself a port of Maximilian Kalus's JSpaceAlertMissionGenerator): threat layout per mission style, data operations, phase timing, the validator, and the 34 book missions (`constructedMissions.ts`, converted from the Java source). Random missions use a small seeded PRNG, so a seed always gives the same mission in this app (but not the same mission as the Android app).
- `src/lib/narration/`: turns events into audio clips and log text, ported from the app's English grammar and parser.
- `src/lib/player/`: Web Audio playback. `timeline.ts` works out when every clip plays: a clip starts at its event time, or when the previous clip ends if that is later. White noise loops until the next clip, and the red alert ambience fills the gaps. `missionPlayer.svelte.ts` schedules everything on the AudioContext clock, so pausing just suspends the context.
- Offline: the service worker caches the app and all audio. A new version is installed in the background and takes over the next time the app is opened.

## Credits and license

The original Android app was designed and developed by Leif Norcott, with contributions from Thomas Arnold, Christoph König, Torbjörn Eklund, kuhrusty and Marcus Zuber. The random mission algorithm comes from Maximilian Kalus's [JSpaceAlertMissionGenerator](https://github.com/mkalus/JSpaceAlertMissionGenerator). The narration audio files come from the Android app.

Space Alert is designed by Vlaada Chvátil and published by Czech Games Edition. This is a fan-made companion and is not affiliated with them.

Licensed under the [GNU General Public License v3.0 or later](LICENSE), because the mission generator is derived from GPL-3.0 code.
