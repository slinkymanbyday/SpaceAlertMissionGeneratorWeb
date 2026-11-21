/*
 * Plays a mission with the Web Audio API. Every clip is scheduled up front on
 * the AudioContext clock, so pausing is just suspending the context: audio and
 * the mission clock stop together and cannot drift apart.
 */
import { AMBIENCE_AUDIO } from '../narration/grammar';
import type { Clip, LogEntry } from '../narration/parser';
import { AudioBank } from './audioBank';
import { setMediaSessionState, setupMediaSession } from './mediaSession';
import { buildSchedule, type Schedule } from './timeline';
import { ScreenWakeLock } from './wakeLock';

export type PlayerStatus = 'empty' | 'ready' | 'loading' | 'playing' | 'paused' | 'finished' | 'error';

/** small lead so the first clip is not clipped while the context warms up */
const START_DELAY = 0.15;
/** clock/log refresh interval */
const TICK_MS = 200;

export interface LoadedMission {
  title: string;
  subtitle?: string;
  clips: Clip[];
  intro: LogEntry[];
}

export class MissionPlayer {
  status = $state<PlayerStatus>('empty');
  /** mission time in seconds */
  clock = $state(0);
  log = $state<LogEntry[]>([]);
  mission = $state<LoadedMission | null>(null);
  loadProgress = $state(0);
  error = $state<string | null>(null);
  /** mission time when the narration ends, once the audio is loaded */
  duration = $state<number | null>(null);

  private ctx: AudioContext | null = null;
  private bank: AudioBank | null = null;
  private schedule: Schedule | null = null;
  private nodes: AudioScheduledSourceNode[] = [];
  private t0 = 0;
  private nextLogIndex = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private readonly wakeLock = new ScreenWakeLock();

  /** Every log line of the loaded mission, including those not read out yet. */
  get fullLog(): LogEntry[] {
    if (!this.mission) return [];
    return [...this.mission.intro, ...this.mission.clips.flatMap((clip) => (clip.log ? [clip.log] : []))];
  }

  get isActive(): boolean {
    return this.status === 'playing' || this.status === 'paused' || this.status === 'loading';
  }

  /** Replaces the current mission (stopping it) without starting playback. */
  load(mission: LoadedMission): void {
    this.stopNodes();
    this.mission = mission;
    this.schedule = null;
    this.duration = null;
    this.resetState();
    setupMediaSession(mission.title, { play: () => void this.play(), pause: () => void this.pause() });
  }

  /**
   * Starts or resumes. Call from a user gesture (a click): browsers only
   * allow audio to start from one.
   */
  async play(): Promise<void> {
    if (!this.mission) return;
    if (this.status === 'paused') {
      await this.ctx?.resume();
      this.status = 'playing';
      this.afterStateChange();
      return;
    }
    if (this.status === 'finished') this.restart();
    if (this.status !== 'ready' && this.status !== 'error') return;

    // create/resume the context synchronously inside the gesture
    const ctx = this.ensureContext();
    const resumed = ctx.resume();
    this.status = 'loading';
    this.error = null;
    try {
      await resumed;
      await this.bank!.loadAll((loaded, total) => (this.loadProgress = loaded / total));
    } catch (e) {
      this.status = 'error';
      this.error = e instanceof Error ? e.message : String(e);
      return;
    }
    // the mission may have been replaced or restarted while loading
    if (this.status !== 'loading' || !this.mission) return;

    this.schedule = buildSchedule(this.mission.clips, (name) => this.bank!.duration(name));
    this.duration = this.schedule.end;
    this.log = []; // the intro is cleared when the mission starts, as in the app
    this.nextLogIndex = 0;
    this.t0 = ctx.currentTime + START_DELAY;
    this.scheduleAll(ctx, this.schedule, this.t0);
    this.status = 'playing';
    this.afterStateChange();
  }

  async pause(): Promise<void> {
    if (this.status !== 'playing') return;
    this.status = 'paused';
    await this.ctx?.suspend();
    this.afterStateChange();
  }

  toggle(): Promise<void> {
    return this.status === 'playing' ? this.pause() : this.play();
  }

  /** Back to the start of the same mission, ready to play. */
  restart(): void {
    this.stopNodes();
    this.resetState();
  }

  private resetState(): void {
    this.stopTicking();
    this.clock = 0;
    this.nextLogIndex = 0;
    this.log = [...(this.mission?.intro ?? [])];
    this.status = this.mission ? 'ready' : 'empty';
    this.loadProgress = 0;
    this.afterStateChange();
    // a suspended context would keep the next mission silent
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      // let iOS play through the ring/silent switch, where supported
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      this.ctx = new AudioContext({ latencyHint: 'playback' });
      this.bank = new AudioBank(this.ctx);
    }
    return this.ctx;
  }

  private scheduleAll(ctx: AudioContext, schedule: Schedule, t0: number): void {
    const bank = this.bank!;
    for (const clip of schedule.clips) {
      const source = ctx.createBufferSource();
      source.buffer = bank.get(clip.audio);
      source.loop = clip.loop;
      source.connect(ctx.destination);
      source.start(t0 + clip.start);
      if (clip.loop) source.stop(t0 + clip.end);
      this.nodes.push(source);
    }
    if (schedule.gaps.length > 0) {
      // one looping ambience track, faded in for each gap
      const ambience = ctx.createBufferSource();
      ambience.buffer = bank.get(AMBIENCE_AUDIO);
      ambience.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t0);
      const ramp = 0.05;
      for (const gap of schedule.gaps) {
        if (gap.end - gap.start < ramp * 4) continue;
        gain.gain.setValueAtTime(0, t0 + gap.start);
        gain.gain.linearRampToValueAtTime(1, t0 + gap.start + ramp);
        gain.gain.setValueAtTime(1, t0 + gap.end - ramp);
        gain.gain.linearRampToValueAtTime(0, t0 + gap.end);
      }
      ambience.connect(gain).connect(ctx.destination);
      ambience.start(t0);
      ambience.stop(t0 + schedule.end);
      this.nodes.push(ambience);
    }
  }

  private stopNodes(): void {
    for (const node of this.nodes) {
      try {
        node.stop();
      } catch {
        // never started
      }
      node.disconnect();
    }
    this.nodes = [];
  }

  private stopTicking(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /**
   * Advances the clock and log. Runs on a timer rather than animation frames
   * so it keeps going (throttled) in a background tab.
   */
  private tick = (): void => {
    if (!this.ctx || !this.schedule || this.status !== 'playing') {
      this.stopTicking();
      return;
    }
    const now = Math.max(0, this.ctx.currentTime - this.t0);
    this.clock = now;
    const clips = this.schedule.clips;
    while (this.nextLogIndex < clips.length && clips[this.nextLogIndex].start <= now) {
      const entry = clips[this.nextLogIndex].log;
      if (entry) this.log.push(entry);
      this.nextLogIndex++;
    }
    if (now >= this.schedule.end) {
      this.status = 'finished';
      this.stopNodes();
      this.stopTicking();
      this.afterStateChange();
    }
  };

  private afterStateChange(): void {
    const playing = this.status === 'playing';
    setMediaSessionState(playing ? 'playing' : this.status === 'paused' ? 'paused' : 'none');
    void (playing ? this.wakeLock.enable() : this.wakeLock.disable());
    if (playing && this.timer === undefined) {
      this.timer = setInterval(this.tick, TICK_MS);
      this.tick();
    } else if (!playing) {
      this.stopTicking();
    }
  }
}

export const player = new MissionPlayer();
