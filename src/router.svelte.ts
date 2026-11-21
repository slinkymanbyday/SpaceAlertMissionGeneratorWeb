/** Minimal hash router: #/ (missions), #/play, #/settings. */
export type Route = 'missions' | 'play' | 'settings';

const ROUTES: Record<string, Route> = { '': 'missions', '/': 'missions', '/play': 'play', '/settings': 'settings' };
const PATHS: Record<Route, string> = { missions: '#/', play: '#/play', settings: '#/settings' };

function parse(hash: string): Route {
  return ROUTES[hash.replace(/^#/, '')] ?? 'missions';
}

export const router = $state({ route: parse(location.hash) });

window.addEventListener('hashchange', () => {
  router.route = parse(location.hash);
  window.scrollTo(0, 0);
});

export function href(route: Route): string {
  return PATHS[route];
}

export function navigate(route: Route): void {
  if (router.route !== route) location.hash = PATHS[route];
}
