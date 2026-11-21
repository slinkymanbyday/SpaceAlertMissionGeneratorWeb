import { createRng } from '../src/lib/generator/rng';
import { generateMission, type MissionAttempt } from '../src/lib/generator/missionImpl';
import { defaultMissionPreferences, type MissionPreferences } from '../src/lib/generator/missionPreferences';
import { Threat, type MissionEvent } from '../src/lib/generator/events';
import type { EventList } from '../src/lib/generator/eventList';
import type { ThreatGroup } from '../src/lib/generator/threatLayoutGenerator';
import * as CM from '../src/lib/generator/constructedMissions';

export function prefs(overrides: Partial<MissionPreferences> = {}): MissionPreferences {
  return { ...defaultMissionPreferences(), ...overrides };
}

/** Phase times for a mission length, like the settings screen does. */
export function phaseTimesFor(length: number): Pick<MissionPreferences, 'minPhaseTime' | 'maxPhaseTime'> {
  return {
    minPhaseTime: [Math.trunc(length * 0.4), Math.trunc(length * 0.35), Math.trunc(length * 0.25)],
    maxPhaseTime: [Math.trunc(length * 0.4 + 15), Math.trunc(length * 0.35 + 15), Math.trunc(length * 0.25 + 15)],
  };
}

/** Like `MissionImpl(prefs).generateMission()` in the Android tests: one rng per seed, up to 5 tries. */
export function generate(p: MissionPreferences): MissionAttempt | null {
  const rng = createRng(p.seed);
  for (let i = 0; i < 5; i++) {
    const attempt = generateMission(p, rng);
    if (attempt) return attempt;
  }
  return null;
}

export function allThreats(groups: readonly ThreatGroup[]): Threat[] {
  return groups.flatMap((g) => [g.internal, g.external].filter((t): t is Threat => t !== null));
}

export function eventsOf(list: EventList): MissionEvent[] {
  return list.events.map((e) => e.event);
}

export function threatsOn(list: EventList): Threat[] {
  return eventsOf(list).filter((e): e is Threat => e instanceof Threat);
}

export const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

export function range(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** All 34 book missions by function name. */
export function constructedMissions(prefix = ''): [string, EventList][] {
  return Object.entries(CM)
    .filter(([name, fn]) => typeof fn === 'function' && name.startsWith(prefix))
    .map(([name, fn]) => [name, (fn as () => EventList)()]);
}
