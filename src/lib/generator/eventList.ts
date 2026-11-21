/*
 * Ordered mission timeline (time in seconds -> event). Ported from the
 * Android app's EventList.kt (a TreeMap there; a sorted array here, missions
 * have a few dozen events at most). GPL-3.0-or-later.
 */
import {
  Announcement,
  ANNOUNCEMENT_PH1_ENDS,
  ANNOUNCEMENT_PH1_ONEMINUTE,
  ANNOUNCEMENT_PH1_START,
  ANNOUNCEMENT_PH1_TWENTYSECS,
  ANNOUNCEMENT_PH2_ENDS,
  ANNOUNCEMENT_PH2_ONEMINUTE,
  ANNOUNCEMENT_PH2_TWENTYSECS,
  ANNOUNCEMENT_PH3_ENDS,
  ANNOUNCEMENT_PH3_ONEMINUTE,
  ANNOUNCEMENT_PH3_TWENTYSECS,
  Threat,
  WhiteNoise,
  WhiteNoiseRestored,
  type MissionEvent,
} from './events';

export interface TimedEvent {
  readonly time: number;
  readonly event: MissionEvent;
}

/** Repeats `runner` until it returns true or `attempts` runs out. */
export function fit(runner: (attempt: number) => boolean, attempts = 100000): boolean {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (runner(attempt)) return true;
  }
  return false;
}

export class EventList {
  private entries: TimedEvent[] = [];
  private end: number | null = null;

  static copyOf(other: EventList): EventList {
    const list = new EventList();
    list.entries = [...other.entries];
    list.end = other.end;
    return list;
  }

  get missionEnd(): number | null {
    return this.end;
  }

  /** Events in time order. */
  get events(): readonly TimedEvent[] {
    return this.entries;
  }

  get size(): number {
    return this.entries.length;
  }

  addPhaseEvents(phase1: number, phase2: number, phase3?: number): void {
    const add = (endOfPhase: number, beforeEnd: number, type: number) => {
      const a = new Announcement(type);
      this.addEvent(endOfPhase - beforeEnd - a.lengthInSeconds, a);
    };
    this.addEvent(0, new Announcement(ANNOUNCEMENT_PH1_START));
    add(phase1, 60, ANNOUNCEMENT_PH1_ONEMINUTE);
    add(phase1, 20, ANNOUNCEMENT_PH1_TWENTYSECS);
    add(phase1, 0, ANNOUNCEMENT_PH1_ENDS);
    if (phase3 === undefined) {
      // two phase missions (test runs): the second phase is the last one
      const end = phase1 + phase2;
      add(end, 60, ANNOUNCEMENT_PH3_ONEMINUTE);
      add(end, 20, ANNOUNCEMENT_PH3_TWENTYSECS);
      add(end, 0, ANNOUNCEMENT_PH3_ENDS);
      this.end = end;
      return;
    }
    add(phase1 + phase2, 60, ANNOUNCEMENT_PH2_ONEMINUTE);
    add(phase1 + phase2, 20, ANNOUNCEMENT_PH2_TWENTYSECS);
    add(phase1 + phase2, 0, ANNOUNCEMENT_PH2_ENDS);
    const end = phase1 + phase2 + phase3;
    add(end, 60, ANNOUNCEMENT_PH3_ONEMINUTE);
    add(end, 20, ANNOUNCEMENT_PH3_TWENTYSECS);
    add(end, 0, ANNOUNCEMENT_PH3_ENDS);
    this.end = end;
  }

  /** Adds white noise and its "communications restored" event right after it. */
  addWhiteNoiseEvents(time: number, length: number): boolean {
    const noise = new WhiteNoise(length);
    const restored = new WhiteNoiseRestored();
    if (!this.checkTime(time, noise.lengthInSeconds + restored.lengthInSeconds)) return false;
    const ok1 = this.addEvent(time, noise);
    const ok2 = this.addEvent(time + noise.lengthInSeconds, restored);
    return ok1 && ok2;
  }

  addEvent(time: number, event: MissionEvent): boolean {
    if (!this.checkTime(time, event.lengthInSeconds)) return false;
    const index = this.upperBound(time);
    if (index > 0 && this.entries[index - 1].time === time) {
      this.entries[index - 1] = { time, event };
    } else {
      this.entries.splice(index, 0, { time, event });
    }
    return true;
  }

  isFree(time: number, length: number): boolean {
    return this.checkTime(time, length);
  }

  /** index of the first entry with entry.time > time */
  private upperBound(time: number): number {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid].time <= time) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  private checkTime(time: number, length: number): boolean {
    if (time < 0) return false;
    if (this.end !== null && time + length > this.end) return false;
    const index = this.upperBound(time);
    // the event starting at or before this time must have finished
    const before = this.entries[index - 1];
    if (before && before.time + before.event.lengthInSeconds > time) return false;
    // the next event must not start before this one has finished
    const after = this.entries[index];
    if (after && time + length > after.time) return false;
    return true;
  }

  /**
   * Resolves unconfirmed reports: with `replace` (5 players) they become
   * normal threats, otherwise they are removed.
   */
  stompUnconfirmedReports(replace: boolean): void {
    const out: TimedEvent[] = [];
    for (const entry of this.entries) {
      const { event } = entry;
      if (event instanceof Threat && !event.isConfirmed) {
        if (replace) {
          const copy = event.copy();
          copy.isConfirmed = true;
          out.push({ time: entry.time, event: copy });
        }
      } else {
        out.push(entry);
      }
    }
    this.entries = out;
  }

  /**
   * Removes all gaps between events, so a mission plays in as little time as
   * possible. White noise is clamped to 4 seconds.
   */
  compressTime(): void {
    let next = 0;
    this.entries = this.entries.map(({ event }, index) => {
      const ev = index > 0 && event instanceof WhiteNoise && event.lengthInSeconds > 4 ? new WhiteNoise(4) : event;
      const time = next;
      next += ev.lengthInSeconds;
      return { time, event: ev };
    });
    // a compressed mission ends after its last event
    if (this.end !== null) this.end = next;
  }

  toString(): string {
    return this.entries.map((e) => `${e.time}=${e.event}`).join(', ');
  }
}
