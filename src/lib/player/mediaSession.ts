/** Lock screen / headset play-pause, where the Media Session API exists. */
export function setupMediaSession(title: string, handlers: { play: () => void; pause: () => void }): void {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Space Alert Mission Generator' });
    navigator.mediaSession.setActionHandler('play', handlers.play);
    navigator.mediaSession.setActionHandler('pause', handlers.pause);
  } catch {
    // unsupported action in this browser
  }
}

export function setMediaSessionState(state: 'playing' | 'paused' | 'none'): void {
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = state;
}
