/** Keeps the screen on while a mission plays, where the Screen Wake Lock API exists. */
export class ScreenWakeLock {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;

  constructor() {
    if (typeof document !== 'undefined') {
      // the browser drops the lock when the page is hidden; take it again on return
      document.addEventListener('visibilitychange', () => {
        if (this.wanted && document.visibilityState === 'visible') void this.acquire();
      });
    }
  }

  async enable(): Promise<void> {
    this.wanted = true;
    await this.acquire();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    const sentinel = this.sentinel;
    this.sentinel = null;
    try {
      await sentinel?.release();
    } catch {
      // already released
    }
  }

  private async acquire(): Promise<void> {
    if (!('wakeLock' in navigator) || (this.sentinel && !this.sentinel.released)) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
    } catch {
      // not allowed right now (e.g. low battery); the mission plays anyway
    }
  }
}
