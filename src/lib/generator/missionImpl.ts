/*
 * Random mission generation. Ported from MissionImpl.kt and
 * generateRandomMission() in MissionType.kt. GPL-3.0-or-later.
 */
import { EventList } from './eventList';
import { generateDataOperations, generateWhiteNoiseChunks } from './dataOperationGenerator';
import { PROFILES } from './missionProfile';
import { defaultMissionPreferences, profileOf, type MissionPreferences } from './missionPreferences';
import { PhasesGenerator } from './phasesGenerator';
import { createRng, randomIn, randomSeed, type Rng } from './rng';
import { ThreatLayoutGenerator, type ThreatGroup } from './threatLayoutGenerator';
import type { DataOperationsBundle } from './dataOperationGenerator';

export interface MissionAttempt {
  events: EventList;
  threats: ThreatGroup[];
  dataOperations: DataOperationsBundle;
}

/** new data operation splits to try when the timeline cannot hold them */
const DATA_OPERATION_ATTEMPTS = 5;
/** timeline attempts for each data operation split */
const PHASE_ATTEMPTS = 20;
/** times a random mission is generated with the player's settings before falling back */
const RANDOM_MISSION_ATTEMPTS = 5;

/** One attempt at a mission with these preferences; null when it cannot be made. */
export function generateMission(prefs: MissionPreferences, rng: Rng): MissionAttempt | null {
  const threats = new ThreatLayoutGenerator(prefs, rng).generateThreats();
  if (threats.length === 0) return null;

  // When a timeline cannot hold the data operations (very high counts in a
  // short mission), draw a new split over the phases and try again.
  for (let attempt = 0; attempt < DATA_OPERATION_ATTEMPTS; attempt++) {
    const bundle = generateDataOperations(prefs, rng);
    if (!bundle.success) return null;
    const whiteNoise = generateWhiteNoiseChunks(rng, profileOf(prefs).whiteNoiseTotal);
    const phaseTimes: [number, number, number] = [0, 1, 2].map((i) =>
      randomIn(rng, [prefs.minPhaseTime[i], prefs.maxPhaseTime[i]]),
    ) as [number, number, number];
    const list = new PhasesGenerator(threats, rng, phaseTimes, bundle, whiteNoise).generate(PHASE_ATTEMPTS);
    if (list) return { events: list, threats, dataOperations: bundle };
  }
  return null;
}

export interface GeneratedMission {
  events: EventList;
  seed: number;
  /** true when the settings could not be met and a closer-to-default mission was made */
  fellBack: boolean;
}

/**
 * Generates a random mission. If the settings cannot produce a mission, the
 * mode's usual data operations and length are used, then a standard mission
 * (keeping the player count and unconfirmed report settings), so the player
 * always gets a mission.
 */
export function generateRandomMission(prefs: MissionPreferences): GeneratedMission {
  const seed = prefs.seed !== 0 ? prefs.seed : randomSeed();
  const rng = createRng(seed);
  for (let i = 0; i < RANDOM_MISSION_ATTEMPTS; i++) {
    const attempt = generateMission(prefs, rng);
    if (attempt) return { events: attempt.events, seed, fellBack: false };
  }

  // keep the kind of mission and its threats, but use the mode's usual data
  // operations and a standard mission length
  const profile = profileOf(prefs);
  const sameMode: MissionPreferences = {
    ...defaultMissionPreferences(),
    mode: prefs.mode,
    players: prefs.players,
    showUnconfirmed: prefs.showUnconfirmed,
    threatLevel: prefs.threatLevel,
    threatUnconfirmed: prefs.threatUnconfirmed,
    dataTransferRange: profile.defaultDataTransfers,
    incomingDataRange: profile.defaultIncomingData,
  };
  for (let i = 0; i < RANDOM_MISSION_ATTEMPTS; i++) {
    const attempt = generateMission(sameMode, rng);
    if (attempt) return { events: attempt.events, seed, fellBack: true };
  }

  const standard = PROFILES.STANDARD;
  const fallback: MissionPreferences = {
    ...defaultMissionPreferences(),
    players: prefs.players,
    showUnconfirmed: prefs.showUnconfirmed,
    threatUnconfirmed: Math.min(prefs.threatUnconfirmed, standard.unconfirmedPoints),
  };
  if (!fallback.showUnconfirmed && fallback.players !== 5) {
    fallback.threatLevel = Math.max(1, fallback.threatLevel - standard.unconfirmedPoints);
  }
  for (let i = 0; i < RANDOM_MISSION_ATTEMPTS; i++) {
    const attempt = generateMission(fallback, rng);
    if (attempt) return { events: attempt.events, seed, fellBack: true };
  }
  throw new Error('Could not generate a standard mission');
}
