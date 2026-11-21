/*
 * Works out when every clip actually plays, the way the Android app's
 * MediaPlayerMainMission plays them: a clip starts at its event time or when
 * the previous clip has finished, whichever is later; white noise loops until
 * the next clip; the red alert ambience plays in the gaps.
 */
import type { Clip, LogEntry } from '../narration/parser';

export interface ScheduledClip {
  audio: string;
  /** seconds from mission start */
  start: number;
  end: number;
  loop: boolean;
  log?: LogEntry;
}

export interface Gap {
  start: number;
  end: number;
}

export interface Schedule {
  clips: ScheduledClip[];
  /** stretches without narration, filled with the ambience */
  gaps: Gap[];
  /** when the last clip ends */
  end: number;
}

export function buildSchedule(clips: readonly Clip[], durationOf: (audio: string) => number): Schedule {
  const scheduled: ScheduledClip[] = [];
  const gaps: Gap[] = [];
  let cursor = 0; // when the previous clip ends
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const start = Math.max(clip.start, cursor);
    if (start > cursor) gaps.push({ start: cursor, end: start });
    const next = clips[i + 1];
    const loop = !!clip.loopUntilNext && next !== undefined;
    // a looping clip plays until the next clip's time (or straight away, if that has passed)
    const end = loop ? Math.max(next.start, start) : start + durationOf(clip.audio);
    scheduled.push({ audio: clip.audio, start, end, loop, log: clip.log });
    cursor = end;
  }
  return { clips: scheduled, gaps, end: cursor };
}

/** m:ss, like the Android stopwatch. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
