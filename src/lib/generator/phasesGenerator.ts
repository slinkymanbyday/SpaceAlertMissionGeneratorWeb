/*
 * Places threats, data operations and white noise on the timeline.
 * Ported from PhasesGenerator.kt. GPL-3.0-or-later.
 */
import {
  DataTransfer,
  IncomingData,
  Threat,
  THREAT_LEVEL_NORMAL,
  WhiteNoiseRestored,
  type MissionEvent,
} from './events';
import { EventList, fit } from './eventList';
import type { DataOperationsBundle } from './dataOperationGenerator';
import { DATA_TRANSFER_END_GAP, INCOMING_DATA_END_GAP, WHITE_NOISE_END_GAP } from './missionValidator';
import type { Rng } from './rng';
import { ThreatGroup } from './threatLayoutGenerator';

const CHANCE_FOR_AMBUSH = [40, 40];
const MIN_TIME_FOR_FIRST = [10, 10];
const MAX_TIME_FOR_FIRST = [20, 40];
const THREATS_WITHIN_PERCENT = 85.0;
const MIN_GAP_BETWEEN_THREATS = 5;
const THREAT_LENGTH = new Threat().lengthInSeconds;
const FIRST_DATA_TRANSFER_START = 10;
const WHITE_NOISE_EARLIEST_START = 10;
const WHITE_NOISE_RESTORED_LENGTH = new WhiteNoiseRestored().lengthInSeconds;
/**
 * Shortest piece when a chunk that does not fit is halved, also the shortest
 * white noise in the book missions. Raising it to the usual 9 seconds costs
 * missions packed with data operations much, or all, of their white noise.
 */
const MIN_WHITE_NOISE_CHUNK = 5;
/** ambush attempts (the Android app tries up to 100000 times) */
const AMBUSH_ATTEMPTS = 1000;

export class PhasesGenerator {
  constructor(
    private readonly threats: readonly ThreatGroup[],
    private readonly rng: Rng,
    private readonly phaseTimes: readonly [number, number, number],
    private readonly bundle: DataOperationsBundle,
    private readonly whiteNoiseChunks: readonly number[],
  ) {}

  generate(tries: number): EventList | null {
    for (let i = 0; i < tries; i++) {
      const list = new EventList();
      if (this.generatePhases(list)) return list;
    }
    return null;
  }

  private generatePhases(list: EventList): boolean {
    const rng = this.rng;
    const phaseTimes = this.phaseTimes;
    // copy, the groups are modified while fitting
    const threats = this.threats.map((g) => new ThreatGroup(g.internal, g.external));
    list.addPhaseEvents(phaseTimes[0], phaseTimes[1], phaseTimes[2]);

    let ambushOccurred = false;
    // an ambush is announced after every other threat of its phase
    let ambushTime1: number | null = null;
    let ambushTime2: number | null = null;

    // ambush in phase 1: a normal external threat on turn 4, announced between
    // the 1 minute and 20 seconds warnings
    const maybeAmbush1 = threats[3].external;
    if (maybeAmbush1 && maybeAmbush1.threatLevel === THREAT_LEVEL_NORMAL && rng.nextInt(100) + 1 < CHANCE_FOR_AMBUSH[0]) {
      const placed = fit(() => {
        const t = rng.nextInt(35) + phaseTimes[0] - 59;
        const ok = list.addEvent(t, maybeAmbush1);
        if (ok) ambushTime1 = t;
        return ok;
      }, AMBUSH_ATTEMPTS);
      if (placed) {
        threats[3].removeExternal();
        ambushOccurred = true; // at most one ambush per mission
      }
    }

    const lastThreatTime = [0, 0];
    const last1 = this.placeThreats(
      list,
      threats,
      [0, 3],
      randomBetween(rng, MIN_TIME_FOR_FIRST[0], MAX_TIME_FOR_FIRST[0]),
      latestBefore(ambushTime1, Math.trunc(phaseTimes[0] * (THREATS_WITHIN_PERCENT / 100))),
    );
    if (last1 === null) return false;
    lastThreatTime[0] = last1;

    // ambush in phase 2 (turn 8)
    const maybeAmbush2 = threats[7].external;
    if (
      !ambushOccurred &&
      maybeAmbush2 &&
      maybeAmbush2.threatLevel === THREAT_LEVEL_NORMAL &&
      rng.nextInt(100) + 1 < CHANCE_FOR_AMBUSH[1]
    ) {
      const placed = fit(() => {
        const t = rng.nextInt(35) + phaseTimes[0] + phaseTimes[1] - 59;
        const ok = list.addEvent(t, maybeAmbush2);
        if (ok) ambushTime2 = t;
        return ok;
      }, AMBUSH_ATTEMPTS);
      if (placed) threats[7].removeExternal();
    }

    const last2 = this.placeThreats(
      list,
      threats,
      [4, 7],
      phaseTimes[0] + randomBetween(rng, MIN_TIME_FOR_FIRST[1], MAX_TIME_FOR_FIRST[1]),
      latestBefore(ambushTime2, phaseTimes[0] + Math.trunc(phaseTimes[1] * (THREATS_WITHIN_PERCENT / 100))),
    );
    if (last2 === null) return false;
    lastThreatTime[1] = last2;

    if (!this.fitDataOperations(list, lastThreatTime)) return false;
    this.fitWhiteNoise(list);
    return true;
  }

  /**
   * Returns the start time of the last threat before the final turn (used to
   * position the first data transfer after the initial threat wave), or 0 when
   * there are no such threats. Returns null when the threats don't fit.
   */
  private placeThreats(
    list: EventList,
    threats: readonly ThreatGroup[],
    [firstTurn, lastTurn]: [number, number],
    firstTime: number,
    lastTime: number,
  ): number | null {
    const rng = this.rng;
    // collect the threats in turn order; a double turn gives two threats,
    // announced in either order as in the built-in missions
    const toPlace: [number, Threat][] = [];
    for (let turn = firstTurn; turn <= lastTurn; turn++) {
      let inTurn = [threats[turn].internal, threats[turn].external].filter((t): t is Threat => t !== null);
      if (inTurn.length > 1 && rng.nextBoolean()) inTurn = inTurn.reverse();
      for (const t of inTurn) toPlace.push([turn, t]);
    }
    if (toPlace.length === 0) return 0;

    let lastThreatTime = 0;
    let currentTime = firstTime; // end of the previous threat
    const placing = toPlace.map(([, t]) => t);
    for (let index = 0; index < toPlace.length; index++) {
      const [turn, threat] = toPlace[index];
      const latest = latestStart(list, placing, index, lastTime);
      const earliest = index === 0 ? firstTime : currentTime + MIN_GAP_BETWEEN_THREATS;
      if (latest === null || earliest > latest) return null;
      // the first threat goes as early as possible, the others spread the
      // available time over the remaining threats, with some randomness
      let start = earliest;
      if (index > 0) {
        const range = latest - earliest;
        const remainingAfter = toPlace.length - index - 1;
        start += rng.nextInt(Math.min(range, Math.trunc((2 * range) / (remainingAfter + 1))) + 1);
      }
      // if that collides with another event (an announcement or an ambush),
      // move to the next free second; latest is always free
      while (!list.addEvent(start, threat)) {
        start++;
        if (start > latest) return null;
      }
      currentTime = start + threat.lengthInSeconds;
      // Track the last threat before the final turn: the first data transfer
      // is placed after this "wave" but before the last turn's threats.
      // (Threats on the last turn start too late for a data transfer to follow.)
      if (turn < lastTurn) lastThreatTime = start;
    }
    return lastThreatTime;
  }

  private fitDataOperations(list: EventList, lastThreatTime: number[]): boolean {
    // work on a copy: this may be retried, and the bundle must not change
    const dataTransfers = [...this.bundle.dataTransfers];
    let phaseStart = 0;
    for (let phase = 0; phase <= 2; phase++) {
      const phaseEnd = phaseStart + this.phaseTimes[phase];
      const from = phaseStart + (phase === 0 ? FIRST_DATA_TRANSFER_START : 0);
      const to = phaseEnd - DATA_TRANSFER_END_GAP;
      // phases 1 and 2: the first data transfer comes shortly after the first threat wave
      if (phase < 2 && dataTransfers[phase] > 0 && lastThreatTime[phase] > 0) {
        const afterWave = Math.max(from, lastThreatTime[phase] + 1);
        if (
          this.placeInWindow(list, new DataTransfer(), afterWave, Math.min(to, afterWave + 30)) ||
          this.placeInWindow(list, new DataTransfer(), from, to)
        ) {
          dataTransfers[phase]--;
        }
      }
      for (let i = 0; i < dataTransfers[phase]; i++) {
        if (!this.placeInWindow(list, new DataTransfer(), from, to)) return false;
      }
      for (let i = 0; i < this.bundle.incomingData[phase]; i++) {
        if (!this.placeInWindow(list, new IncomingData(), phaseStart, phaseEnd - INCOMING_DATA_END_GAP)) return false;
      }
      phaseStart = phaseEnd;
    }
    return true;
  }

  private placeInWindow(list: EventList, event: MissionEvent, from: number, to: number): boolean {
    const free: number[] = [];
    for (let t = Math.max(from, 0); t <= to; t++) if (list.isFree(t, event.lengthInSeconds)) free.push(t);
    if (free.length === 0) return false;
    return list.addEvent(free[this.rng.nextInt(free.length)], event);
  }

  private fitWhiteNoise(list: EventList): void {
    const missionEnd = this.phaseTimes[0] + this.phaseTimes[1] + this.phaseTimes[2];
    const chunks = [...this.whiteNoiseChunks];
    while (chunks.length > 0) {
      const chunk = chunks.shift()!;
      // the chunk and its "restored" announcement end before the last part of the mission
      const latest = missionEnd - WHITE_NOISE_END_GAP - chunk - WHITE_NOISE_RESTORED_LENGTH;
      const free: number[] = [];
      for (let t = WHITE_NOISE_EARLIEST_START; t <= latest; t++) {
        if (list.isFree(t, chunk + WHITE_NOISE_RESTORED_LENGTH)) free.push(t);
      }
      if (free.length > 0 && list.addWhiteNoiseEvents(free[this.rng.nextInt(free.length)], chunk)) continue;
      if (Math.trunc(chunk / 2) >= MIN_WHITE_NOISE_CHUNK) {
        const half = Math.trunc(chunk / 2);
        chunks.unshift(half, chunk - half);
      }
      // otherwise the chunk is skipped
    }
  }
}

function randomBetween(rng: Rng, min: number, max: number): number {
  return rng.nextInt(max - min + 1) + min;
}

function latestBefore(ambushTime: number | null, lastTime: number): number {
  if (ambushTime === null) return lastTime;
  return Math.min(lastTime, ambushTime - MIN_GAP_BETWEEN_THREATS - THREAT_LENGTH);
}

/**
 * Latest free start for threat `index` that still leaves room for the
 * threats after it before `lastTime`.
 */
function latestStart(list: EventList, threats: readonly Threat[], index: number, lastTime: number): number | null {
  let limit = lastTime;
  for (let k = threats.length - 1; k >= index; k--) {
    const length = threats[k].lengthInSeconds;
    let start = limit;
    while (start >= 0 && !list.isFree(start, length)) start--;
    if (start < 0) return null;
    if (k === index) return start;
    // the threat before this one must finish a gap before it starts
    limit = start - MIN_GAP_BETWEEN_THREATS - threats[k - 1].lengthInSeconds;
  }
  return null;
}
