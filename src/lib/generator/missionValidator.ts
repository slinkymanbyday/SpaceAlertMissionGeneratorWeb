/*
 * Checks a mission against the rules the built-in missions follow.
 * Ported from MissionValidator.kt. GPL-3.0-or-later.
 */
import {
  Announcement,
  ANNOUNCEMENT_PH1_ENDS,
  ANNOUNCEMENT_PH2_ENDS,
  ANNOUNCEMENT_PH3_ENDS,
  DataTransfer,
  IncomingData,
  Threat,
  WhiteNoise,
  type MissionEvent,
} from './events';
import type { EventList } from './eventList';
import { inRange, type IntRange } from './rng';

export const DATA_TRANSFER_END_GAP = 45;
export const INCOMING_DATA_END_GAP = 40;
export const WHITE_NOISE_END_GAP = 35;

export interface MissionExpectation {
  threatPoints?: number;
  unconfirmedPoints?: number;
  dataTransfers?: IntRange;
  incomingData?: IntRange;
  doubleThreats?: boolean;
}

const PHASE_END_TYPES = new Set([ANNOUNCEMENT_PH1_ENDS, ANNOUNCEMENT_PH2_ENDS, ANNOUNCEMENT_PH3_ENDS]);

export function phaseEnds(list: EventList): number[] {
  return list.events
    .filter(({ event }) => event instanceof Announcement && PHASE_END_TYPES.has(event.type))
    .map(({ time, event }) => time + event.lengthInSeconds)
    .sort((a, b) => a - b);
}

export function validateMission(list: EventList, expected: MissionExpectation = {}): string[] {
  const problems: string[] = [];
  const entries = list.events;
  const ends = phaseEnds(list);
  if (ends.length === 0) return ['no phase end announcements'];
  const missionEnd = ends[ends.length - 1];

  // timeline: no overlaps, nothing outside the mission
  let previousEnd = 0;
  let previous: MissionEvent | null = null;
  for (const { time, event } of entries) {
    if (time < 0) problems.push(`${event} starts before 0 (${time})`);
    if (time < previousEnd) problems.push(`${event} at ${time} overlaps ${previous} (ends ${previousEnd})`);
    if (time + event.lengthInSeconds > missionEnd) problems.push(`${event} at ${time} ends after the mission (${missionEnd})`);
    if (!(event instanceof Announcement)) {
      for (const boundary of ends.slice(0, -1)) {
        if (time < boundary && time + event.lengthInSeconds > boundary) {
          problems.push(`${event} at ${time} crosses the end of a phase (${boundary})`);
        }
      }
    }
    previousEnd = Math.max(previousEnd, time + event.lengthInSeconds);
    previous = event;
  }

  // threats
  const threats = entries.filter((e): e is { time: number; event: Threat } => e.event instanceof Threat);
  for (const { time, event: threat } of threats) {
    if (!inRange(threat.time, [1, 8])) problems.push(`threat with turn ${threat.time} at ${time}`);
    if (ends.length >= 3 && time >= ends[1]) problems.push(`threat in phase 3 at ${time}`);
    // turns 1-4 are announced in phase 1, turns 5-8 in phase 2 (the second test
    // run announces turn 4 exactly as phase 1 ends)
    if (inRange(threat.time, [1, 4]) && time > ends[0]) problems.push(`turn ${threat.time} threat announced in phase 2 or later`);
    if (inRange(threat.time, [5, 8]) && (time < ends[0] || (ends.length >= 2 && time >= ends[1]))) {
      problems.push(`turn ${threat.time} threat announced outside phase 2`);
    }
  }
  const turnsInOrder = threats.map((t) => t.event.time);
  if (turnsInOrder.some((t, i) => i > 0 && t < turnsInOrder[i - 1])) {
    problems.push(`threats not announced in turn order: ${turnsInOrder}`);
  }
  const byTurn = new Map<number, Threat[]>();
  for (const { event } of threats) byTurn.set(event.time, [...(byTurn.get(event.time) ?? []), event]);
  for (const [turn, inTurn] of byTurn) {
    if (inTurn.filter((t) => t.isInternal).length > 1) problems.push(`two internal threats on turn ${turn}`);
    if (inTurn.filter((t) => !t.isInternal).length > 1) problems.push(`two external threats on turn ${turn}`);
    if (expected.doubleThreats === false && inTurn.length > 1) {
      problems.push(`${inTurn.length} threats on turn ${turn} without double threats`);
    }
  }
  const internalTurns = new Set([...byTurn].filter(([, t]) => t.some((x) => x.isInternal)).map(([turn]) => turn));
  for (const turn of internalTurns) {
    if (internalTurns.has(turn + 1)) problems.push(`internal threats on consecutive turns ${turn} and ${turn + 1}`);
  }
  const points = threats.reduce((a, t) => a + t.event.threatLevel, 0);
  if (expected.threatPoints !== undefined && points !== expected.threatPoints) {
    problems.push(`threat points ${points}, expected ${expected.threatPoints}`);
  }
  const unconfirmed = threats.filter((t) => !t.event.isConfirmed).reduce((a, t) => a + t.event.threatLevel, 0);
  if (expected.unconfirmedPoints !== undefined && unconfirmed !== expected.unconfirmedPoints) {
    problems.push(`unconfirmed points ${unconfirmed}, expected ${expected.unconfirmedPoints}`);
  }

  // data operations and white noise: none in the last part of a phase, as in
  // the built-in missions
  for (const { time, event } of entries) {
    const phaseEnd = ends.find((e) => time < e);
    if (phaseEnd === undefined) continue;
    if (event instanceof DataTransfer && time > phaseEnd - DATA_TRANSFER_END_GAP) {
      problems.push(`data transfer at ${time}, less than ${DATA_TRANSFER_END_GAP}s before the end of its phase (${phaseEnd})`);
    }
    if (event instanceof IncomingData && time > phaseEnd - INCOMING_DATA_END_GAP) {
      problems.push(`incoming data at ${time}, less than ${INCOMING_DATA_END_GAP}s before the end of its phase (${phaseEnd})`);
    }
    if (event instanceof WhiteNoise && time + event.lengthInSeconds > missionEnd - WHITE_NOISE_END_GAP) {
      problems.push(`white noise at ${time}, ending less than ${WHITE_NOISE_END_GAP}s before the end of the mission`);
    }
  }

  const dataTransfers = entries.filter((e) => e.event instanceof DataTransfer).length;
  if (expected.dataTransfers && !inRange(dataTransfers, expected.dataTransfers)) {
    problems.push(`${dataTransfers} data transfers, expected ${expected.dataTransfers}`);
  }
  const incomingData = entries.filter((e) => e.event instanceof IncomingData).length;
  if (expected.incomingData && !inRange(incomingData, expected.incomingData)) {
    problems.push(`${incomingData} incoming data, expected ${expected.incomingData}`);
  }
  return problems;
}
