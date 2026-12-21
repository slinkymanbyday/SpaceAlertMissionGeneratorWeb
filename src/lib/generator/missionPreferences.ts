/*
 * Generator input. Ported from MissionPreferences.kt and
 * MissionImpl.parsePreferences(). GPL-3.0-or-later.
 */
import type { IntRange } from './rng';
import { PROFILES, type MissionMode, type MissionProfile } from './missionProfile';

export interface MissionPreferences {
  /** 0 = pick a random seed */
  seed: number;
  players: number;
  showUnconfirmed: boolean;
  mode: MissionMode;
  /** the threat level for 5 players, with unconfirmed reports already accounted for */
  threatLevel: number;
  /** threat points that are unconfirmed reports */
  threatUnconfirmed: number;
  incomingDataRange: IntRange;
  dataTransferRange: IntRange;
  minPhaseTime: [number, number, number];
  maxPhaseTime: [number, number, number];
}

export function profileOf(prefs: MissionPreferences): MissionProfile {
  return PROFILES[prefs.mode];
}

export function defaultMissionPreferences(): MissionPreferences {
  return {
    seed: 0,
    players: 5,
    showUnconfirmed: false,
    mode: 'STANDARD',
    threatLevel: 8,
    threatUnconfirmed: 1,
    incomingDataRange: [1, 6],
    dataTransferRange: [3, 4],
    minPhaseTime: [205, 180, 140],
    maxPhaseTime: [240, 225, 155],
  };
}

/** What the user picks on the settings screen. */
export interface RandomMissionSettings {
  mode: MissionMode;
  /** player count, used when unconfirmed reports are resolved automatically */
  players: number;
  /** resolve unconfirmed reports for the player count (Android: "stomp") */
  resolveUnconfirmed: boolean;
  /** 5 player threat level */
  threatLevel: number;
  missionLength: number;
  incomingData: IntRange;
  dataTransfers: IntRange;
  seed?: number;
}

/** Builds generator preferences from the settings, like MissionImpl.parsePreferences(). */
export function toMissionPreferences(settings: RandomMissionSettings): MissionPreferences {
  const prefs = defaultMissionPreferences();
  prefs.players = settings.players;
  prefs.threatLevel = settings.threatLevel;
  prefs.mode = settings.mode;
  const unconfirmedValue = PROFILES[settings.mode].unconfirmedPoints;
  if (!settings.resolveUnconfirmed) {
    // they want unconfirmed reports
    prefs.showUnconfirmed = true;
    prefs.threatUnconfirmed = unconfirmedValue;
  } else {
    // unconfirmed reports are normal threats with 5 players and left out with
    // fewer, so generate without them and lower the difficulty instead (to no
    // less than 1: a mission without threats cannot be generated)
    prefs.showUnconfirmed = false;
    prefs.threatUnconfirmed = 0;
    if (prefs.players !== 5) prefs.threatLevel = Math.max(1, prefs.threatLevel - unconfirmedValue);
  }
  prefs.incomingDataRange = settings.incomingData;
  prefs.dataTransferRange = settings.dataTransfers;
  const length = settings.missionLength;
  prefs.minPhaseTime = [Math.trunc(length * 0.4), Math.trunc(length * 0.35), Math.trunc(length * 0.25)];
  prefs.maxPhaseTime = [Math.trunc(length * 0.4 + 15), Math.trunc(length * 0.35 + 15), Math.trunc(length * 0.25 + 15)];
  prefs.seed = settings.seed ?? 0;
  return prefs;
}
