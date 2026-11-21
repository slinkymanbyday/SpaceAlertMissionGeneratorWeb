/*
 * Mission catalogue: random missions plus the built-in missions, and building
 * the timeline to play. Ported from MissionType.kt. GPL-3.0-or-later.
 */
import * as CM from './constructedMissions';
import { EventList } from './eventList';
import { generateRandomMission } from './missionImpl';
import { toMissionPreferences, type RandomMissionSettings } from './missionPreferences';

export type MissionGroup =
  | 'RANDOM'
  | 'TEST_RUNS'
  | 'SIMULATIONS'
  | 'ADVANCED_SIMULATIONS'
  | 'REAL_MISSIONS'
  | 'DOUBLE_ACTION_EASY'
  | 'DOUBLE_ACTION_STANDARD';

export const GROUP_LABELS: Record<MissionGroup, string> = {
  RANDOM: 'Random',
  TEST_RUNS: 'Test Runs',
  SIMULATIONS: 'Simulations',
  ADVANCED_SIMULATIONS: 'Advanced Simulations',
  REAL_MISSIONS: 'Real Missions',
  DOUBLE_ACTION_EASY: 'Double Action Easy',
  DOUBLE_ACTION_STANDARD: 'Double Action Standard',
};

const DOUBLE_ACTION_INTRO =
  'Please note: the double action cards from the expansion "Space Alert: The New Frontier" are required to play this mission.';

export interface MissionType {
  readonly id: string;
  readonly name: string;
  /** short name used inside its group */
  readonly shortName: string;
  readonly group: MissionGroup;
  readonly introduction?: string;
  /** builds the book mission's timeline; absent for random missions */
  readonly build?: () => EventList;
}

function book(
  id: string,
  name: string,
  group: MissionGroup,
  build: () => EventList,
  introduction?: string,
  shortName = name,
): MissionType {
  return { id, name, shortName, group, build, introduction };
}

export const RANDOM_MISSION: MissionType = { id: 'random', name: 'Random Mission', shortName: 'Random', group: 'RANDOM' };

export const MISSION_TYPES: readonly MissionType[] = [
  RANDOM_MISSION,
  book('first-test-run', 'First Test Run', 'TEST_RUNS', CM.firstTestRun),
  book('second-test-run', 'Second Test Run', 'TEST_RUNS', CM.secondTestRun),
  book('simulation-1', 'Simulation 1', 'SIMULATIONS', CM.simulation1),
  book('simulation-2', 'Simulation 2', 'SIMULATIONS', CM.simulation2),
  book('simulation-3', 'Simulation 3', 'SIMULATIONS', CM.simulation3),
  book('advanced-simulation-1', 'Advanced Simulation 1', 'ADVANCED_SIMULATIONS', CM.advancedsimulation1, undefined, 'Simulation 1'),
  book('advanced-simulation-2', 'Advanced Simulation 2', 'ADVANCED_SIMULATIONS', CM.advancedsimulation2, undefined, 'Simulation 2'),
  book('advanced-simulation-3', 'Advanced Simulation 3', 'ADVANCED_SIMULATIONS', CM.advancedsimulation3, undefined, 'Simulation 3'),
  book('mission-1', 'Mission 1', 'REAL_MISSIONS', CM.realmission1),
  book('mission-2', 'Mission 2', 'REAL_MISSIONS', CM.realmission2),
  book('mission-3', 'Mission 3', 'REAL_MISSIONS', CM.realmission3),
  book('mission-4', 'Mission 4', 'REAL_MISSIONS', CM.realmission4),
  book('mission-5', 'Mission 5', 'REAL_MISSIONS', CM.realmission5),
  book('mission-6', 'Mission 6', 'REAL_MISSIONS', CM.realmission6),
  book('mission-7', 'Mission 7', 'REAL_MISSIONS', CM.realmission7),
  book('mission-8', 'Mission 8', 'REAL_MISSIONS', CM.realmission8),
  ...[1, 2, 3, 4, 5, 6].map((n) =>
    book(
      `double-action-easy-${n}`,
      `Double Action Easy ${n}`,
      'DOUBLE_ACTION_EASY',
      (CM as unknown as Record<string, () => EventList>)[`doubleActionEasierMission${n}`],
      DOUBLE_ACTION_INTRO,
      `Mission ${n}`,
    ),
  ),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) =>
    book(
      `double-action-${n}`,
      `Double Action ${n}`,
      'DOUBLE_ACTION_STANDARD',
      (CM as unknown as Record<string, () => EventList>)[`doubleActionMission${n}`],
      DOUBLE_ACTION_INTRO,
      `Mission ${n}`,
    ),
  ),
];

export function missionById(id: string | null | undefined): MissionType {
  return MISSION_TYPES.find((m) => m.id === id) ?? RANDOM_MISSION;
}

export function missionsByGroup(): [MissionGroup, MissionType[]][] {
  const groups = new Map<MissionGroup, MissionType[]>();
  for (const m of MISSION_TYPES) groups.set(m.group, [...(groups.get(m.group) ?? []), m]);
  return [...groups];
}

export interface BuiltMission {
  events: EventList;
  /** seed of a random mission, so it can be replayed */
  seed?: number;
  fellBack?: boolean;
}

export interface PlayOptions {
  resolveUnconfirmed: boolean;
  players: number;
  compressTime: boolean;
}

/** Builds the timeline to play for a mission type. */
export function buildMission(type: MissionType, options: PlayOptions, random: RandomMissionSettings): BuiltMission {
  if (!type.build) {
    const generated = generateRandomMission(toMissionPreferences(random));
    const events = EventList.copyOf(generated.events);
    if (options.compressTime) events.compressTime();
    return { events, seed: generated.seed, fellBack: generated.fellBack };
  }
  const events = type.build();
  if (options.resolveUnconfirmed) events.stompUnconfirmedReports(options.players === 5);
  if (options.compressTime) events.compressTime();
  return { events };
}
