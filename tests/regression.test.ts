/*
 * Regression tests for issues found during code review.
 * Each test describes the expected (fixed) behaviour.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  Announcement,
  ANNOUNCEMENT_PH1_START,
  Threat,
  WhiteNoise,
  WhiteNoiseRestored,
} from '../src/lib/generator/events';
import { EventList } from '../src/lib/generator/eventList';
import { generateWhiteNoiseChunks, spread } from '../src/lib/generator/dataOperationGenerator';
import { createRng } from '../src/lib/generator/rng';
import { parseEvent } from '../src/lib/narration/parser';
import { PhasesGenerator } from '../src/lib/generator/phasesGenerator';
import { ThreatGroup } from '../src/lib/generator/threatLayoutGenerator';
import { toMissionPreferences } from '../src/lib/generator/missionPreferences';
import { MISSION_MODES, PROFILES } from '../src/lib/generator/missionProfile';
import { generateRandomMission } from '../src/lib/generator/missionImpl';
import { randomSeed } from '../src/lib/generator/rng';
import { range, sum, threatsOn } from './helpers';

describe('Announcement.lengthInSeconds', () => {
  it('throws for an unknown announcement type instead of returning -1', () => {
    const a = new Announcement(999);
    expect(() => a.lengthInSeconds).toThrow();
  });

  it('returns correct length for known types', () => {
    expect(new Announcement(ANNOUNCEMENT_PH1_START).lengthInSeconds).toBe(10);
  });
});

describe('parser threat time bounds', () => {
  it('throws a clear error for threat.time = 0', () => {
    const t = Threat.external(0, true, false, 1);
    expect(() => parseEvent(60, t)).toThrow(/turn|time/i);
  });

  it('throws a clear error for threat.time = 9', () => {
    const t = Threat.external(9, true, false, 1);
    expect(() => parseEvent(60, t)).toThrow(/turn|time/i);
  });

  it('parses valid threat times 1-8 without error', () => {
    for (const time of range(1, 8)) {
      const t = Threat.external(time, true, false, 1);
      expect(() => parseEvent(60, t)).not.toThrow();
    }
  });
});

describe('generateWhiteNoiseChunks max chunk size', () => {
  it('never produces a chunk larger than chunkRange max', () => {
    for (const seed of range(1, 500)) {
      const chunks = generateWhiteNoiseChunks(createRng(seed), [45, 60], [9, 20]);
      for (const c of chunks) {
        expect(c, `seed ${seed}: chunk ${c} exceeds max 20 (chunks: ${chunks})`).toBeLessThanOrEqual(20);
      }
    }
  });

  it('never produces a chunk shorter than chunkRange min', () => {
    for (const seed of range(1, 500)) {
      const chunks = generateWhiteNoiseChunks(createRng(seed), [45, 60], [9, 20]);
      for (const c of chunks) {
        expect(c, `seed ${seed}: chunk ${c} is below min 9 (chunks: ${chunks})`).toBeGreaterThanOrEqual(9);
      }
    }
  });

  it('chunks still sum to the total', () => {
    for (const seed of range(1, 500)) {
      const chunks = generateWhiteNoiseChunks(createRng(seed), [45, 60], [9, 20]);
      expect(sum(chunks)).toBeGreaterThanOrEqual(45);
      expect(sum(chunks)).toBeLessThanOrEqual(60);
    }
  });
});

describe('spread with empty overflowOrder', () => {
  it('does not produce NaN keys when overflowOrder is empty and total exceeds capacity', () => {
    const counts = spread(createRng(1), 10, [[0, 1], [0, 1], [0, 1]], []);
    // All capacity is 3, total is 10. With no overflow order, excess cannot be placed.
    // The result should not have NaN properties and sum should not exceed capacity.
    expect(Object.keys(counts).every((k) => !Number.isNaN(Number(k)))).toBe(true);
    expect(sum(counts)).toBeLessThanOrEqual(3);
  });
});

describe('PhasesGenerator.generate attempt count', () => {
  it('runs exactly `tries` attempts, not tries + 1', () => {
    const threats = Array.from({ length: 8 }, () => new ThreatGroup(null, null));
    threats[0] = new ThreatGroup(null, Threat.external(1, true, false, 1));
    const bundle = { incomingData: [0, 0, 0] as [number, number, number], dataTransfers: [0, 0, 0] as [number, number, number], success: true };
    // a threat never fits in a 5 second phase; each attempt adds the phase events once
    const gen = new PhasesGenerator(threats, createRng(1), [5, 5, 5], bundle, []);
    const attempts = vi.spyOn(EventList.prototype, 'addPhaseEvents');
    try {
      expect(gen.generate(3)).toBeNull();
      expect(attempts).toHaveBeenCalledTimes(3);
    } finally {
      attempts.mockRestore();
    }
  });
});

describe('compressTime clamps white noise at any index', () => {
  it('clamps a white noise event even when it is the first entry', () => {
    const list = new EventList();
    // Manually construct a list where white noise is first (bypassing addPhaseEvents)
    const raw = list as unknown as { entries: { time: number; event: unknown }[]; end: number | null };
    raw.entries = [
      { time: 0, event: new WhiteNoise(30) },
      { time: 35, event: new WhiteNoiseRestored() },
    ];
    raw.end = 100;
    list.compressTime();
    const first = list.events[0].event;
    expect(first).toBeInstanceOf(WhiteNoise);
    expect((first as WhiteNoise).lengthInSeconds).toBe(4);
  });

  it('clamps all white noise events, not just those after index 0', () => {
    const list = new EventList();
    list.addPhaseEvents(240, 210, 150);
    list.addWhiteNoiseEvents(100, 30);
    list.addWhiteNoiseEvents(200, 25);
    list.compressTime();
    for (const { event } of list.events) {
      if (event instanceof WhiteNoise) {
        expect(event.lengthInSeconds).toBe(4);
      }
    }
  });
});

describe('randomSeed without crypto', () => {
  it('falls back gracefully when crypto.getRandomValues is unavailable', () => {
    const original = globalThis.crypto;
    try {
      // Simulate an environment without crypto
      Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true });
      const seed = randomSeed();
      expect(typeof seed).toBe('number');
      expect(seed).not.toBe(0);
      expect(Number.isInteger(seed)).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true, writable: true });
    }
  });
});

describe('low threat levels with fewer than 5 players', () => {
  it('keeps at least 1 threat point instead of falling back to a much harder standard mission', () => {
    for (const mode of MISSION_MODES) {
      const profile = PROFILES[mode];
      for (const threatLevel of range(1, 3)) {
        const mission = generateRandomMission(
          toMissionPreferences({
            mode,
            players: 4,
            resolveUnconfirmed: true,
            threatLevel,
            missionLength: profile.defaultMissionLength,
            incomingData: profile.defaultIncomingData,
            dataTransfers: profile.defaultDataTransfers,
            seed: 5,
          }),
        );
        const points = sum(threatsOn(mission.events).map((t) => t.threatLevel));
        expect(mission.fellBack, `${mode} level ${threatLevel}`).toBe(false);
        expect(points, `${mode} level ${threatLevel}`).toBe(Math.max(1, threatLevel - profile.unconfirmedPoints));
      }
    }
  });
});

describe('EventList.addEvent at an occupied time', () => {
  it('rejects adding an event at the exact same time as an existing event', () => {
    const list = new EventList();
    list.addPhaseEvents(240, 210, 150);
    // There is already an announcement at time 0
    const result = list.addEvent(0, new WhiteNoise(5));
    expect(result).toBe(false);
    // The original event should still be there, unchanged
    expect(list.events[0].time).toBe(0);
    expect(list.events[0].event).toBeInstanceOf(Announcement);
  });

  it('does not silently replace events at the same timestamp', () => {
    const list = new EventList();
    list.addPhaseEvents(240, 210, 150);
    const sizeBefore = list.size;
    list.addEvent(0, new WhiteNoise(5));
    expect(list.size).toBe(sizeBefore);
  });
});

describe('placeThreats lastThreatTime', () => {
  it('tracks a single threat on a non-last turn (index > 0 bug fix)', () => {
    // One threat on turn 1 (index 0 in threats array, but turn 0 < lastTurn 3)
    // The old code skipped index 0, leaving lastThreatTime = 0.
    // With the fix, lastThreatTime = the threat's start time.
    const threats = Array.from({ length: 8 }, () => new ThreatGroup(null, null));
    threats[0] = new ThreatGroup(null, Threat.external(1, true, false, 1));

    const bundle = { incomingData: [0, 0, 0] as [number, number, number], dataTransfers: [1, 0, 0] as [number, number, number], success: true };
    // many seeds: a randomly placed transfer often lands after the threat by luck
    for (const seed of range(1, 50)) {
      const list = new PhasesGenerator(threats, createRng(seed), [240, 210, 150], bundle, []).generate(20);
      expect(list, `seed ${seed}`).not.toBeNull();
      const threatTime = list!.events.find((e) => e.event instanceof Threat)!.time;
      const transferTime = list!.events.find((e) => e.event.kind === 'dataTransfer')!.time;
      // right after the 15 second threat, within the 30 second window
      expect(transferTime, `seed ${seed}`).toBeGreaterThanOrEqual(threatTime + 15);
      expect(transferTime, `seed ${seed}`).toBeLessThanOrEqual(threatTime + 31);
    }
  });

  it('tracks the last threat before the final turn when there are multiple threats', () => {
    // Threats on turns 1, 2, and 4 (turn 4 = index 3 = lastTurn).
    // lastThreatTime should be the start of the turn 2 threat (index 1),
    // which is the last threat before the final turn.
    const threats = Array.from({ length: 8 }, () => new ThreatGroup(null, null));
    threats[0] = new ThreatGroup(null, Threat.external(1, true, false, 1));
    threats[1] = new ThreatGroup(null, Threat.external(2, true, false, 2));
    threats[3] = new ThreatGroup(null, Threat.external(4, true, false, 3));

    const bundle = { incomingData: [0, 0, 0] as [number, number, number], dataTransfers: [1, 0, 0] as [number, number, number], success: true };
    const gen = new PhasesGenerator(threats, createRng(42), [240, 210, 150], bundle, []);
    const list = gen.generate(20);
    expect(list).not.toBeNull();

    const threatEvents = list!.events.filter((e) => e.event instanceof Threat);
    const dtEvent = list!.events.find((e) => e.event.kind === 'dataTransfer');
    expect(threatEvents.length).toBe(3);
    expect(dtEvent).toBeDefined();

    // The data transfer should come after the turn 2 threat (the last threat
    // before the final turn), not before all threats.
    const turn2Threat = threatEvents.find((e) => (e.event as Threat).time === 2);
    expect(turn2Threat).toBeDefined();
    expect(dtEvent!.time).toBeGreaterThanOrEqual(turn2Threat!.time + 15);
  });

  it('returns 0 when all threats are on the last turn (intentional: no room after)', () => {
    // Threats only on turn 4 (index 3 = lastTurn). lastThreatTime stays 0
    // because turn < lastTurn is false. The data transfer is placed anywhere.
    const threats = Array.from({ length: 8 }, () => new ThreatGroup(null, null));
    threats[3] = new ThreatGroup(Threat.internal(4, true, false), Threat.external(4, true, false, 2));

    const bundle = { incomingData: [0, 0, 0] as [number, number, number], dataTransfers: [1, 0, 0] as [number, number, number], success: true };
    const gen = new PhasesGenerator(threats, createRng(42), [240, 210, 150], bundle, []);
    const list = gen.generate(20);
    expect(list).not.toBeNull();
    // Mission should still generate successfully
    expect(list!.events.filter((e) => e.event instanceof Threat).length).toBe(2);
    expect(list!.events.some((e) => e.event.kind === 'dataTransfer')).toBe(true);
  });
});
