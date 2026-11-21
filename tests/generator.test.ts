/* Ported from the Android app's generator unit tests. */
import { describe, expect, it } from 'vitest';
import { createRng, inRange } from '../src/lib/generator/rng';
import { DataTransfer, IncomingData, Threat, THREAT_LEVEL_SERIOUS } from '../src/lib/generator/events';
import { EventList } from '../src/lib/generator/eventList';
import { MAX_SINGLE_ACTION_THREAT_LEVEL, MISSION_MODES, PROFILES, type MissionMode, type MissionProfile } from '../src/lib/generator/missionProfile';
import { generateDataOperations, generateWhiteNoiseChunks } from '../src/lib/generator/dataOperationGenerator';
import { ThreatLayoutGenerator } from '../src/lib/generator/threatLayoutGenerator';
import { phaseEnds, validateMission } from '../src/lib/generator/missionValidator';
import { generateRandomMission } from '../src/lib/generator/missionImpl';
import { toMissionPreferences } from '../src/lib/generator/missionPreferences';
import type { IntRange } from '../src/lib/generator/rng';
import { allThreats, constructedMissions, eventsOf, generate, phaseTimesFor, prefs, range, sum, threatsOn } from './helpers';

const doubleActionPrefs = (seed: number) =>
  prefs({
    seed,
    mode: 'DOUBLE_ACTION',
    threatLevel: 12,
    showUnconfirmed: true,
    threatUnconfirmed: 2,
    dataTransferRange: [5, 7],
    minPhaseTime: [336, 294, 210],
    maxPhaseTime: [351, 309, 225],
  });
const standardPrefs = (seed: number) => prefs({ seed, showUnconfirmed: true, threatUnconfirmed: 1 });

describe('validator', () => {
  it('passes all 34 book missions', () => {
    const missions = constructedMissions();
    expect(missions).toHaveLength(34);
    const problems = missions.flatMap(([name, list]) => validateMission(list).map((p) => `${name}: ${p}`));
    expect(problems).toEqual([]);
  });

  it('catches broken missions', () => {
    const list = new EventList();
    list.addPhaseEvents(240, 210, 150);
    // bypass addEvent's checks
    const raw = list as unknown as { entries: { time: number; event: unknown }[] };
    raw.entries.push(
      { time: 588, event: new DataTransfer() },
      { time: 300, event: Threat.internal(2, true, false) },
      { time: 100, event: Threat.internal(3, true, false) },
      { time: 130, event: Threat.internal(4, true, true) },
      { time: 160, event: Threat.internal(5, true, true) },
    );
    raw.entries.sort((a, b) => a.time - b.time);
    const problems = validateMission(list, { threatPoints: 8, dataTransfers: [2, 3] }).join('\n');
    for (const expected of [
      'ends after the mission',
      'overlaps',
      'turn 2 threat announced in phase 2 or later',
      'turn order',
      'consecutive turns',
      'threat points',
      'data transfers',
    ]) {
      expect(problems).toContain(expected);
    }
  });

  it('passes random missions across levels, lengths and modes', () => {
    const problems: string[] = [];
    for (const double of [false, true]) {
      for (const level of [1, 4, 8, 11, 12, 14]) {
        for (const length of [540, 840]) {
          for (const seed of range(1, 15)) {
            const p = prefs({ seed, threatLevel: level, mode: double ? 'DOUBLE_ACTION' : 'STANDARD', ...phaseTimesFor(length) });
            const label = `double=${double} level=${level} length=${length} seed=${seed}`;
            const mission = generate(p);
            if (!mission) {
              problems.push(`${label}: failed to generate`);
              continue;
            }
            const expected = {
              threatPoints: double ? level : Math.min(level, MAX_SINGLE_ACTION_THREAT_LEVEL),
              dataTransfers: p.dataTransferRange,
              incomingData: p.incomingDataRange,
              doubleThreats: double,
            };
            problems.push(...validateMission(mission.events, expected).map((x) => `${label}: ${x}`));
          }
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('threat layout', () => {
  const layout = (mode: MissionMode, level: number, unconfirmed: number, seed: number) =>
    new ThreatLayoutGenerator(prefs({ mode, threatLevel: level, threatUnconfirmed: unconfirmed }), createRng(seed)).generateThreats();

  it('makes exactly the requested unconfirmed points', () => {
    for (const mode of MISSION_MODES) {
      for (const level of range(2, 14)) {
        for (const unconfirmed of [0, 1, 2]) {
          for (const seed of range(1, 20)) {
            const groups = layout(mode, level, unconfirmed, seed);
            const label = `${mode} level ${level} unconfirmed ${unconfirmed} seed ${seed}`;
            expect(groups.length, label).toBeGreaterThan(0);
            expect(sum(allThreats(groups).filter((t) => !t.isConfirmed).map((t) => t.threatLevel)), label).toBe(unconfirmed);
            if (unconfirmed >= level) continue;
            const full = groups
              .map((g, t) => ({ t, inTurn: [g.internal, g.external].filter((x): x is Threat => x !== null) }))
              .filter(({ inTurn }) => inTurn.length > 0 && inTurn.every((x) => !x.isConfirmed))
              .map(({ t }) => t);
            expect(full.some((t) => full.includes(t + 1)), `${label}: fully unconfirmed turns ${full}`).toBe(false);
          }
        }
      }
    }
  });

  it('never repeats a sector', () => {
    for (const seed of range(1, 100)) {
      const sectors = layout('DOUBLE_ACTION', 12, 2, seed).flatMap((g) => (g.external ? [g.external.sector] : []));
      expect(sectors.every((s, i) => i === 0 || s !== sectors[i - 1])).toBe(true);
      expect(sectors.every((s) => inRange(s, [1, 3]))).toBe(true);
    }
  });

  it('follows the profile at the default levels', () => {
    for (const mode of MISSION_MODES) {
      const p = PROFILES[mode];
      for (const seed of range(1, 300)) {
        const groups = layout(mode, p.defaultThreatLevel, p.unconfirmedPoints, seed);
        const all = allThreats(groups);
        const label = `${mode} seed ${seed}`;
        const p1 = sum(all.filter((t) => t.time <= 4).map((t) => t.threatLevel));
        const p2 = sum(all.filter((t) => t.time > 4).map((t) => t.threatLevel));
        expect(p1 + p2, label).toBe(p.defaultThreatLevel);
        expect(Math.abs(p1 - p2), label).toBeLessThanOrEqual(p.phasePointSplitMaxDiff);
        expect(inRange(sum(all.filter((t) => t.isInternal).map((t) => t.threatLevel)), p.internalPoints), label).toBe(true);
        expect(inRange(all.filter((t) => t.threatLevel === THREAT_LEVEL_SERIOUS).length, p.seriousThreats), label).toBe(true);
        expect(inRange(groups.filter((g) => g.internal && g.external).length, p.doubleTurns), label).toBe(true);
        expect(inRange(groups.filter((g) => !g.internal && !g.external).length, p.emptyTurns), label).toBe(true);
      }
    }
  });

  it('varies the number of double turns in double action', () => {
    const counts = new Map<number, number>();
    for (const seed of range(1, 300)) {
      const doubles = layout('DOUBLE_ACTION', 12, 2, seed).filter((g) => g.internal && g.external).length;
      counts.set(doubles, (counts.get(doubles) ?? 0) + 1);
    }
    expect(counts.get(1) ?? 0).toBeGreaterThan(30);
    expect(counts.get(2) ?? 0).toBeGreaterThan(30);
  });

  it('gives different layouts for nearby seeds', () => {
    const counts = new Map<number, number>();
    for (const seed of range(1, 300)) {
      const p1 = sum(allThreats(layout('STANDARD', 8, 1, seed)).filter((t) => t.time <= 4).map((t) => t.threatLevel));
      counts.set(p1, (counts.get(p1) ?? 0) + 1);
    }
    for (const points of [3, 4, 5]) expect(counts.get(points) ?? 0).toBeGreaterThan(30);
  });

  it('clamps single action and fails impossible settings', () => {
    expect(sum(allThreats(layout('STANDARD', 14, 1, 1)).map((t) => t.threatLevel))).toBe(MAX_SINGLE_ACTION_THREAT_LEVEL);
    expect(layout('DOUBLE_ACTION', 0, 0, 1)).toEqual([]);
    expect(layout('DOUBLE_ACTION', 40, 0, 1)).toEqual([]);
  });
});

describe('threat numbers and placement', () => {
  it('generates the requested points at every level', () => {
    for (const double of [false, true]) {
      for (const level of range(1, 14)) {
        for (const seed of range(1, 40)) {
          const label = `level ${level} double=${double} seed ${seed}`;
          const mission = generate(prefs({ seed, threatLevel: level, mode: double ? 'DOUBLE_ACTION' : 'STANDARD' }));
          expect(mission, `${label} failed to generate`).not.toBeNull();
          const expected = double ? level : Math.min(level, MAX_SINGLE_ACTION_THREAT_LEVEL);
          expect(sum(allThreats(mission!.threats).map((t) => t.threatLevel)), label).toBe(expected);
        }
      }
    }
  });

  it('keeps single action limits', () => {
    for (const level of range(1, 14)) {
      for (const seed of range(1, 40)) {
        const label = `level ${level} seed ${seed}`;
        const mission = generate(prefs({ seed, threatLevel: level }));
        expect(mission, label).not.toBeNull();
        for (const g of mission!.threats) expect(g.internal && g.external, label).toBeFalsy();
        const all = allThreats(mission!.threats);
        expect(all.length, label).toBeLessThanOrEqual(8);
        expect(all.filter((t) => t.isSerious).length, label).toBeLessThanOrEqual(3);
      }
    }
  });

  it('puts every generated threat on the timeline, in turn order', () => {
    for (const [name, make] of [
      ['standard', standardPrefs],
      ['double action', doubleActionPrefs],
    ] as const) {
      for (const seed of range(1, 200)) {
        const mission = generate(make(seed));
        expect(mission, `${name} seed ${seed}`).not.toBeNull();
        const generated = allThreats(mission!.threats);
        const onTimeline = threatsOn(mission!.events);
        expect(onTimeline.length, `${name} seed ${seed}`).toBe(generated.length);
        expect(sum(onTimeline.map((t) => t.threatLevel))).toBe(sum(generated.map((t) => t.threatLevel)));
        const turns = onTimeline.map((t) => t.time);
        expect(turns, `${name} seed ${seed}`).toEqual([...turns].sort((a, b) => a - b));
      }
    }
  });

  it('always generates dense double threat missions', () => {
    for (const level of [12, 13, 14]) {
      for (const seed of range(1, 150)) {
        expect(generate(prefs({ seed, threatLevel: level, mode: 'DOUBLE_ACTION' })), `level ${level} seed ${seed}`).not.toBeNull();
      }
    }
  });
});

describe('data operations', () => {
  it('puts every data operation on the timeline', () => {
    const configs: [string, (seed: number) => ReturnType<typeof prefs>][] = [
      ['default', (seed) => prefs({ seed })],
      [
        'max data at shortest length',
        (seed) => prefs({ seed, dataTransferRange: [10, 10], incomingDataRange: [6, 6], minPhaseTime: [216, 189, 135], maxPhaseTime: [231, 204, 150] }),
      ],
      ['double action', doubleActionPrefs],
    ];
    for (const [name, make] of configs) {
      for (const seed of range(1, 150)) {
        const p = make(seed);
        const mission = generate(p);
        expect(mission, `${name} seed ${seed} failed`).not.toBeNull();
        const events = eventsOf(mission!.events);
        const dt = events.filter((e) => e instanceof DataTransfer).length;
        const id = events.filter((e) => e instanceof IncomingData).length;
        expect(dt, `${name} seed ${seed}`).toBe(sum(mission!.dataOperations.dataTransfers));
        expect(id, `${name} seed ${seed}`).toBe(sum(mission!.dataOperations.incomingData));
        expect(inRange(dt, p.dataTransferRange)).toBe(true);
        expect(inRange(id, p.incomingDataRange)).toBe(true);
      }
    }
  });

  it('spreads data operations following the profile', () => {
    for (const mode of MISSION_MODES) {
      const p = PROFILES[mode];
      for (const total of range(1, 10)) {
        for (const seed of range(1, 50)) {
          const id = Math.min(total, 6);
          const bundle = generateDataOperations(prefs({ mode, dataTransferRange: [total, total], incomingDataRange: [id, id] }), createRng(seed));
          for (const [label, counts, ranges, expected] of [
            ['DT', bundle.dataTransfers, p.dataTransfersPerPhase, total],
            ['ID', bundle.incomingData, p.incomingDataPerPhase, id],
          ] as const) {
            const name = `${mode} ${label} total ${total} seed ${seed}: ${counts}`;
            expect(sum(counts), name).toBe(expected);
            if (expected >= sum(ranges.map((r) => r[0])) && expected <= sum(ranges.map((r) => r[1]))) {
              for (const phase of [0, 1, 2]) expect(inRange(counts[phase], ranges[phase]), name).toBe(true);
              for (const a of [0, 1, 2])
                for (const b of [0, 1, 2]) {
                  if (counts[b] < ranges[b][1] && counts[b] >= ranges[b][0]) {
                    expect(counts[a] - counts[b] <= 1 || counts[a] <= ranges[a][0], name).toBe(true);
                  }
                }
            }
          }
          if (total > sum(p.dataTransfersPerPhase.map((r) => r[1]))) {
            expect(bundle.dataTransfers[2]).toBeGreaterThan(p.dataTransfersPerPhase[2][1]);
          }
        }
      }
    }
  });
});

describe('reproducibility', () => {
  const describeList = (list: EventList) => list.toString();

  it('gives the same mission for the same seed', () => {
    for (const seed of range(1, 30)) {
      for (const double of [false, true]) {
        const make = () => generate(prefs({ seed, mode: double ? 'DOUBLE_ACTION' : 'STANDARD', threatLevel: double ? 12 : 8 }))!.events;
        expect(describeList(make())).toBe(describeList(make()));
      }
    }
  });

  it('splits white noise into chunks that add up to the total', () => {
    for (const seed of range(1, 500)) {
      const chunks = generateWhiteNoiseChunks(createRng(seed), [45, 60]);
      expect(inRange(sum(chunks), [45, 60])).toBe(true);
      expect(chunks.every((c) => inRange(c, [1, 20 + 9 - 1]))).toBe(true);
    }
  });

  it('gives a random mission seed that replays the same mission', () => {
    const settings = {
      mode: 'DOUBLE_ACTION' as const,
      players: 4,
      resolveUnconfirmed: true,
      threatLevel: 12,
      missionLength: 810,
      incomingData: [2, 3] as const,
      dataTransfers: [5, 7] as const,
    };
    const first = generateRandomMission(toMissionPreferences(settings));
    const again = generateRandomMission(toMissionPreferences({ ...settings, seed: first.seed }));
    expect(describeList(again.events)).toBe(describeList(first.events));
  });
});

describe('profiles describe the book missions', () => {
  const check = (name: string, list: EventList, profile: MissionProfile, unconfirmedRange: IntRange = [profile.unconfirmedPoints, profile.unconfirmedPoints]) => {
    const problems: string[] = [];
    const ends = phaseEnds(list);
    const threats = threatsOn(list);
    const points = (t: Threat[]) => sum(t.map((x) => x.threatLevel));
    const byTurn = range(1, 8).map((turn) => threats.filter((t) => t.time === turn));
    const p1 = points(threats.filter((t) => t.time <= 4));
    const p2 = points(threats.filter((t) => t.time >= 5));
    if (Math.abs(p1 - p2) > profile.phasePointSplitMaxDiff) problems.push(`split ${p1}/${p2}`);
    const internal = points(threats.filter((t) => t.isInternal));
    if (!inRange(internal, profile.internalPoints)) problems.push(`internal points ${internal}`);
    const serious = threats.filter((t) => t.isSerious).length;
    if (!inRange(serious, profile.seriousThreats)) problems.push(`serious ${serious}`);
    const doubles = byTurn.filter((t) => t.length > 1).length;
    if (!inRange(doubles, profile.doubleTurns)) problems.push(`double turns ${doubles}`);
    const empty = byTurn.filter((t) => t.length === 0).length;
    if (!inRange(empty, profile.emptyTurns)) problems.push(`empty turns ${empty}`);
    if (!profile.allowSeriousPair && byTurn.some((t) => t.length > 1 && t.every((x) => x.isSerious))) problems.push('serious pair');
    const unconfirmed = points(threats.filter((t) => !t.isConfirmed));
    if (!inRange(unconfirmed, unconfirmedRange)) problems.push(`unconfirmed ${unconfirmed}`);
    const rules = profile.turnRules;
    for (const t of threats) {
      const r = !t.isInternal && !t.isSerious ? rules.normalExternal : !t.isInternal ? rules.seriousExternal : !t.isSerious ? rules.normalInternal : rules.seriousInternal;
      if (!inRange(t.time, r)) problems.push(`turn rule: ${t}`);
    }
    for (const phase of [0, 1, 2]) {
      const inPhase = list.events.filter(({ time }) => time < ends[phase] && (phase === 0 || time >= ends[phase - 1]));
      const dt = inPhase.filter((e) => e.event instanceof DataTransfer).length;
      const id = inPhase.filter((e) => e.event instanceof IncomingData).length;
      if (!inRange(dt, profile.dataTransfersPerPhase[phase])) problems.push(`phase ${phase + 1} data transfers ${dt}`);
      if (!inRange(id, profile.incomingDataPerPhase[phase])) problems.push(`phase ${phase + 1} incoming data ${id}`);
    }
    return problems.map((p) => `${name}: ${p}`);
  };

  it('standard profile matches the real missions', () => {
    expect(constructedMissions('realmission').flatMap(([n, l]) => check(n, l, PROFILES.STANDARD))).toEqual([]);
  });

  it('double action easy profile matches the easy missions', () => {
    const problems = constructedMissions('doubleActionEasierMission')
      .flatMap(([n, l]) => check(n, l, PROFILES.DOUBLE_ACTION_EASY, [1, 3]))
      .filter((p) => p !== 'doubleActionEasierMission6: serious pair');
    expect(problems).toEqual([]);
  });

  it('double action profile matches the double action missions', () => {
    expect(constructedMissions('doubleActionMission').flatMap(([n, l]) => check(n, l, PROFILES.DOUBLE_ACTION))).toEqual([]);
  });
});
