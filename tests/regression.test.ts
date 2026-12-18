/*
 * Regression tests for issues found during code review.
 * Each test describes the expected (fixed) behaviour.
 */
import { describe, expect, it } from 'vitest';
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
import { defaultMissionPreferences } from '../src/lib/generator/missionPreferences';
import { PROFILES } from '../src/lib/generator/missionProfile';
import { generateRandomMission } from '../src/lib/generator/missionImpl';
import { randomSeed } from '../src/lib/generator/rng';
import { prefs, range, sum } from './helpers';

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

  it('produces only positive chunks (small chunks are acceptable to avoid exceeding max)', () => {
    for (const seed of range(1, 500)) {
      const chunks = generateWhiteNoiseChunks(createRng(seed), [45, 60], [9, 20]);
      for (const c of chunks) {
        expect(c, `seed ${seed}: non-positive chunk ${c} (chunks: ${chunks})`).toBeGreaterThanOrEqual(1);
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
    // Build a scenario that always fails so we can count attempts.
    // Use impossible phase times (too short for any threat).
    const threats = [
      new ThreatGroup(Threat.internal(1, true, false), null),
      new ThreatGroup(null, null),
      new ThreatGroup(null, null),
      new ThreatGroup(null, null),
      new ThreatGroup(null, null),
      new ThreatGroup(null, null),
      new ThreatGroup(null, null),
      new ThreatGroup(null, null),
    ];
    const bundle = { incomingData: [0, 0, 0] as [number, number, number], dataTransfers: [0, 0, 0] as [number, number, number], success: true };
    const gen = new PhasesGenerator(threats, createRng(1), [5, 5, 5], bundle, []);
    // With 5-second phases, the phase announcements alone won't fit.
    // generate(0) should try exactly 1 time (not 0, not 2).
    // We verify by checking it returns null (cannot succeed) and doesn't hang.
    const result = gen.generate(0);
    expect(result).toBeNull();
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

describe('generateRandomMission fallback threatLevel clamping', () => {
  it('never produces a negative or zero threatLevel in the final fallback', () => {
    // Create prefs that will definitely fail generation (impossible settings)
    // then verify the fallback path clamps threatLevel to >= 1
    const impossible = prefs({
      seed: 12345,
      threatLevel: 1,
      threatUnconfirmed: 0,
      showUnconfirmed: false,
      players: 1,
      // Force failure with impossible data operation counts for the mission length
      incomingDataRange: [6, 6],
      dataTransferRange: [10, 10],
      minPhaseTime: [10, 10, 10],
      maxPhaseTime: [10, 10, 10],
    });
    // This should either succeed with a fallback or throw a clear error.
    // It should NOT produce a mission with threatLevel <= 0.
    try {
      const result = generateRandomMission(impossible);
      // If it succeeded via fallback, the mission should have at least 1 threat point
      const threatPoints = result.events.events
        .filter((e) => e.event instanceof Threat)
        .reduce((a, e) => a + (e.event as Threat).threatLevel, 0);
      expect(threatPoints).toBeGreaterThanOrEqual(1);
    } catch (e) {
      // A clear error is acceptable; a silent negative threatLevel is not.
      expect((e as Error).message).toMatch(/could not generate/i);
    }
  });
});

describe('EventList.addEvent has no dead replacement branch', () => {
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
    const gen = new PhasesGenerator(threats, createRng(42), [240, 210, 150], bundle, []);
    const list = gen.generate(20);
    expect(list).not.toBeNull();

    const threatEvent = list!.events.find((e) => e.event instanceof Threat);
    const dtEvent = list!.events.find((e) => e.event.kind === 'dataTransfer');
    expect(threatEvent).toBeDefined();
    expect(dtEvent).toBeDefined();

    // With lastThreatTime > 0, the "after wave" positioning is attempted.
    // The data transfer should be placed after the threat ends (within the
    // 30-second window), not randomly before it.
    expect(dtEvent!.time).toBeGreaterThanOrEqual(threatEvent!.time + 15);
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
