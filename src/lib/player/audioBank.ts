import { AUDIO_FILES, audioUrl } from '../narration/grammar';

/** Decoded narration clips, loaded once per AudioContext. */
export class AudioBank {
  private buffers = new Map<string, AudioBuffer>();
  private loading: Promise<void> | null = null;

  constructor(private readonly ctx: BaseAudioContext) {}

  get(name: string): AudioBuffer {
    const buffer = this.buffers.get(name);
    if (!buffer) throw new Error(`Audio not loaded: ${name}`);
    return buffer;
  }

  duration(name: string): number {
    return this.get(name).duration;
  }

  /** Loads every clip; safe to call repeatedly. */
  loadAll(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    if (!this.loading) {
      let loaded = 0;
      const total = AUDIO_FILES.length;
      this.loading = Promise.all(
        AUDIO_FILES.map(async (name) => {
          const response = await fetch(audioUrl(name));
          if (!response.ok) throw new Error(`Could not load ${name} (${response.status})`);
          const data = await response.arrayBuffer();
          this.buffers.set(name, await this.ctx.decodeAudioData(data));
          onProgress?.(++loaded, total);
        }),
      ).then(
        () => undefined,
        (error) => {
          this.loading = null; // allow a retry
          throw error;
        },
      );
    }
    return this.loading;
  }
}
