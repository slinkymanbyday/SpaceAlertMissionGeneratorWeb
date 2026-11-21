/*
 * Per mission style rules for random missions, matching the built-in missions
 * of that style. Ported from MissionProfile.kt. GPL-3.0-or-later.
 */
import type { IntRange } from './rng';

export interface TurnRules {
  readonly normalExternal: IntRange;
  readonly seriousExternal: IntRange;
  readonly normalInternal: IntRange;
  readonly seriousInternal: IntRange;
}

export interface MissionProfile {
  readonly defaultThreatLevel: number;
  /** unconfirmed part of the base threat level */
  readonly unconfirmedPoints: number;
  readonly phasePointSplitMaxDiff: number;
  readonly internalPoints: IntRange;
  readonly seriousThreats: IntRange;
  readonly maxSeriousThreats: number;
  readonly doubleTurns: IntRange;
  readonly emptyTurns: IntRange;
  readonly allowSeriousPair: boolean;
  readonly turnRules: TurnRules;
  readonly defaultDataTransfers: IntRange;
  readonly dataTransfersPerPhase: readonly IntRange[];
  readonly defaultIncomingData: IntRange;
  readonly incomingDataPerPhase: readonly IntRange[];
  readonly defaultMissionLength: number;
  readonly whiteNoiseTotal: IntRange;
}

const DOUBLE_ACTION_TURN_RULES: TurnRules = {
  normalExternal: [1, 8],
  seriousExternal: [2, 8],
  normalInternal: [2, 8],
  seriousInternal: [3, 7],
};

export type MissionMode = 'STANDARD' | 'DOUBLE_ACTION_EASY' | 'DOUBLE_ACTION';

export const MISSION_MODES: readonly MissionMode[] = ['STANDARD', 'DOUBLE_ACTION_EASY', 'DOUBLE_ACTION'];

export const MISSION_MODE_LABELS: Record<MissionMode, string> = {
  STANDARD: 'Standard',
  DOUBLE_ACTION_EASY: 'Double Action (easier)',
  DOUBLE_ACTION: 'Double Action',
};

export const PROFILES: Record<MissionMode, MissionProfile> = {
  STANDARD: {
    defaultThreatLevel: 8,
    unconfirmedPoints: 1,
    phasePointSplitMaxDiff: 2,
    internalPoints: [1, 3],
    seriousThreats: [1, 3],
    maxSeriousThreats: 3,
    doubleTurns: [0, 0],
    emptyTurns: [1, 3],
    allowSeriousPair: false,
    turnRules: {
      normalExternal: [1, 8],
      seriousExternal: [2, 7],
      normalInternal: [2, 7],
      seriousInternal: [3, 6],
    },
    defaultDataTransfers: [3, 4],
    dataTransfersPerPhase: [
      [0, 2],
      [1, 2],
      [0, 2],
    ],
    defaultIncomingData: [2, 4],
    incomingDataPerPhase: [
      [0, 3],
      [0, 3],
      [0, 1],
    ],
    defaultMissionLength: 540,
    whiteNoiseTotal: [45, 60],
  },
  DOUBLE_ACTION_EASY: {
    defaultThreatLevel: 10,
    unconfirmedPoints: 2,
    phasePointSplitMaxDiff: 2,
    internalPoints: [2, 4],
    seriousThreats: [1, 3],
    maxSeriousThreats: 8,
    doubleTurns: [0, 2],
    emptyTurns: [0, 3],
    allowSeriousPair: false,
    turnRules: DOUBLE_ACTION_TURN_RULES,
    defaultDataTransfers: [5, 6],
    dataTransfersPerPhase: [
      [1, 3],
      [1, 3],
      [1, 3],
    ],
    defaultIncomingData: [2, 3],
    incomingDataPerPhase: [
      [0, 2],
      [0, 2],
      [0, 1],
    ],
    defaultMissionLength: 780,
    whiteNoiseTotal: [55, 95],
  },
  DOUBLE_ACTION: {
    defaultThreatLevel: 12,
    unconfirmedPoints: 2,
    phasePointSplitMaxDiff: 2,
    internalPoints: [2, 5],
    seriousThreats: [2, 4],
    maxSeriousThreats: 8,
    doubleTurns: [1, 2],
    emptyTurns: [0, 1],
    allowSeriousPair: false,
    turnRules: DOUBLE_ACTION_TURN_RULES,
    defaultDataTransfers: [5, 7],
    dataTransfersPerPhase: [
      [1, 3],
      [1, 3],
      [1, 3],
    ],
    defaultIncomingData: [2, 3],
    incomingDataPerPhase: [
      [0, 2],
      [0, 2],
      [0, 1],
    ],
    defaultMissionLength: 810,
    whiteNoiseTotal: [45, 95],
  },
};

export function hasDoubleThreats(mode: MissionMode): boolean {
  return PROFILES[mode].doubleTurns[1] > 0;
}

/** Single action missions have one threat per turn and at most 3 serious threats. */
export const MAX_SINGLE_ACTION_THREAT_LEVEL = 11;
export const MAX_DOUBLE_ACTION_THREAT_LEVEL = 14;

export function maxThreatLevel(mode: MissionMode): number {
  return hasDoubleThreats(mode) ? MAX_DOUBLE_ACTION_THREAT_LEVEL : MAX_SINGLE_ACTION_THREAT_LEVEL;
}
