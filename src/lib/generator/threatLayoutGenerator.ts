/*
 * Picks which turns get which threats, following the mission style's profile.
 * Ported from ThreatLayoutGenerator.kt. GPL-3.0-or-later.
 */
import {
  Threat,
  THREAT_LEVEL_SERIOUS,
  THREAT_POSITION_EXTERNAL,
  THREAT_POSITION_INTERNAL,
  THREAT_SECTOR_BLUE,
  THREAT_SECTOR_RED,
  THREAT_SECTOR_WHITE,
} from './events';
import { hasDoubleThreats, MAX_SINGLE_ACTION_THREAT_LEVEL, type MissionProfile, type TurnRules } from './missionProfile';
import { profileOf, type MissionPreferences } from './missionPreferences';
import { inRange, type IntRange, type Rng } from './rng';

/** Threats of one turn: 0 none, 1 normal, 2 serious. */
export class ThreatGroup {
  constructor(
    public internal: Threat | null = null,
    public external: Threat | null = null,
  ) {}
  removeExternal(): Threat | null {
    const ret = this.external;
    this.external = null;
    return ret;
  }
}

export interface TurnSlot {
  readonly internal: number;
  readonly external: number;
}

const slotPoints = (s: TurnSlot) => s.internal + s.external;
const slotSerious = (s: TurnSlot) => (s.internal === 2 ? 1 : 0) + (s.external === 2 ? 1 : 0);
const slotNormal = (s: TurnSlot) => (s.internal === 1 ? 1 : 0) + (s.external === 1 ? 1 : 0);

export interface PatternStats {
  points: number;
  internalPoints: number;
  serious: number;
  normal: number;
  doubles: number;
  empties: number;
  firstInternal: boolean;
  lastInternal: boolean;
}

function statsOf(turns: readonly TurnSlot[]): PatternStats {
  const sum = (f: (s: TurnSlot) => number) => turns.reduce((a, s) => a + f(s), 0);
  return {
    points: sum(slotPoints),
    internalPoints: sum((s) => s.internal),
    serious: sum(slotSerious),
    normal: sum(slotNormal),
    doubles: turns.filter((s) => s.internal > 0 && s.external > 0).length,
    empties: turns.filter((s) => slotPoints(s) === 0).length,
    firstInternal: turns[0].internal > 0,
    lastInternal: turns[turns.length - 1].internal > 0,
  };
}

interface PatternGroup {
  stats: PatternStats;
  patterns: TurnSlot[][];
}

const patternCache = new Map<string, PatternGroup[]>();

function distance(value: number, [first, last]: IntRange): number {
  if (value < first) return first - value;
  if (value > last) return value - last;
  return 0;
}

export class ThreatLayoutGenerator {
  private readonly profile: MissionProfile;
  private readonly doubleThreats: boolean;
  readonly threatPoints: number;

  constructor(
    private readonly prefs: MissionPreferences,
    private readonly rng: Rng,
  ) {
    this.profile = profileOf(prefs);
    this.doubleThreats = hasDoubleThreats(prefs.mode);
    this.threatPoints =
      !this.doubleThreats && prefs.threatLevel > MAX_SINGLE_ACTION_THREAT_LEVEL
        ? MAX_SINGLE_ACTION_THREAT_LEVEL
        : prefs.threatLevel;
  }

  /** 8 turns of threats, or an empty array when the settings cannot be met. */
  generateThreats(): ThreatGroup[] {
    if (this.threatPoints < 1) return [];
    const turns = this.pickLayout();
    if (!turns) return [];
    const groups = turns.map(
      (slot, index) =>
        new ThreatGroup(
          slot.internal > 0 ? newThreat(index + 1, slot.internal, THREAT_POSITION_INTERNAL) : null,
          slot.external > 0 ? newThreat(index + 1, slot.external, THREAT_POSITION_EXTERNAL) : null,
        ),
    );
    this.markUnconfirmed(groups);
    this.assignSectors(groups);
    return groups;
  }

  pickLayout(): TurnSlot[] | null {
    const phase1 = this.patterns(0);
    const phase2 = this.patterns(1);
    const profile = this.profile;
    // an odd number of unconfirmed points needs a normal threat
    const needsNormal = this.prefs.threatUnconfirmed % 2 === 1;
    let bestPenalty = Number.MAX_SAFE_INTEGER;
    let best: [PatternGroup, PatternGroup][] = [];
    let weights: number[] = [];
    for (const g1 of phase1) {
      const s1 = g1.stats;
      for (const g2 of phase2) {
        const s2 = g2.stats;
        if (s1.points + s2.points !== this.threatPoints) continue;
        if (s1.lastInternal && s2.firstInternal) continue; // turns 4 and 5
        const serious = s1.serious + s2.serious;
        if (serious > profile.maxSeriousThreats) continue;
        if (needsNormal && s1.normal + s2.normal === 0) continue;
        const penalty =
          distance(Math.abs(s1.points - s2.points), [0, profile.phasePointSplitMaxDiff]) +
          distance(s1.internalPoints + s2.internalPoints, profile.internalPoints) +
          distance(serious, profile.seriousThreats) +
          (this.doubleThreats ? distance(s1.doubles + s2.doubles, profile.doubleTurns) : 0) +
          distance(s1.empties + s2.empties, profile.emptyTurns);
        if (penalty > bestPenalty) continue;
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          best = [];
          weights = [];
        }
        best.push([g1, g2]);
        weights.push(g1.patterns.length * g2.patterns.length);
      }
    }
    if (best.length === 0) return null;
    // every pattern pair with the best penalty is equally likely
    const total = weights.reduce((a, b) => a + b, 0);
    let pick = Math.floor(this.rng.nextDouble() * total);
    let index = 0;
    while (pick >= weights[index]) {
      pick -= weights[index];
      index++;
    }
    const [g1, g2] = best[index];
    return [
      ...g1.patterns[this.rng.nextInt(g1.patterns.length)],
      ...g2.patterns[this.rng.nextInt(g2.patterns.length)],
    ];
  }

  private patterns(phase: number): PatternGroup[] {
    const key = JSON.stringify([this.profile.turnRules, this.profile.allowSeriousPair, this.doubleThreats, phase]);
    let cached = patternCache.get(key);
    if (!cached) {
      cached = this.enumeratePatterns(phase);
      patternCache.set(key, cached);
    }
    return cached;
  }

  private enumeratePatterns(phase: number): PatternGroup[] {
    let patterns: TurnSlot[][] = [[]];
    for (let offset = 1; offset <= 4; offset++) {
      const slots = this.allowedSlots(phase * 4 + offset);
      patterns = patterns.flatMap((prefix) =>
        slots
          // no internal threats on consecutive turns
          .filter((slot) => !(slot.internal > 0 && (prefix[prefix.length - 1]?.internal ?? 0) > 0))
          .map((slot) => [...prefix, slot]),
      );
    }
    // group by stats, keeping first-seen order
    const groups = new Map<string, PatternGroup>();
    for (const pattern of patterns) {
      const stats = statsOf(pattern);
      const k = JSON.stringify(stats);
      const group = groups.get(k);
      if (group) group.patterns.push(pattern);
      else groups.set(k, { stats, patterns: [pattern] });
    }
    return [...groups.values()];
  }

  private allowedSlots(turn: number): TurnSlot[] {
    const rules: TurnRules = this.profile.turnRules;
    const slots: TurnSlot[] = [];
    for (let internal = 0; internal <= 2; internal++) {
      for (let external = 0; external <= 2; external++) {
        const ok =
          (internal === 0 || external === 0 || this.doubleThreats) &&
          !(internal === 2 && external === 2 && !this.profile.allowSeriousPair) &&
          (internal !== 1 || inRange(turn, rules.normalInternal)) &&
          (internal !== 2 || inRange(turn, rules.seriousInternal)) &&
          (external !== 1 || inRange(turn, rules.normalExternal)) &&
          (external !== 2 || inRange(turn, rules.seriousExternal));
        if (ok) slots.push({ internal, external });
      }
    }
    return slots;
  }

  private markUnconfirmed(groups: ThreatGroup[]): void {
    const target = this.prefs.threatUnconfirmed;
    if (target <= 0) return;
    const threats = groups.flatMap((g) => [g.internal, g.external].filter((t): t is Threat => t !== null));
    const candidates: Threat[][] = [];
    const collect = (start: number, chosen: Threat[], sum: number) => {
      if (sum === target) {
        candidates.push(chosen);
        return;
      }
      for (let i = start; i < threats.length; i++) {
        if (sum + threats[i].threatLevel <= target) collect(i + 1, [...chosen, threats[i]], sum + threats[i].threatLevel);
      }
    };
    collect(0, [], 0);

    const fullyUnconfirmedInARow = (chosen: Threat[]) => {
      const full = new Set<number>();
      groups.forEach((g, turn) => {
        const inTurn = [g.internal, g.external].filter((t): t is Threat => t !== null);
        if (inTurn.length > 0 && inTurn.every((t) => chosen.includes(t))) full.add(turn);
      });
      return [...full].some((t) => full.has(t + 1));
    };
    const spread = (chosen: Threat[]) => {
      const inPhase1 = chosen.filter((t) => t.time <= 4).length;
      return Math.max(inPhase1, chosen.length - inPhase1) <= Math.trunc((chosen.length + 1) / 2);
    };

    const serious = this.rng.nextInt(Math.trunc(target / 2) + 1);
    const rules: ((c: Threat[]) => boolean)[] = [
      (c) => c.filter((t) => t.threatLevel === THREAT_LEVEL_SERIOUS).length === serious && spread(c) && !fullyUnconfirmedInARow(c),
      (c) => spread(c) && !fullyUnconfirmedInARow(c),
      (c) => !fullyUnconfirmedInARow(c),
      () => true,
    ];
    for (const rule of rules) {
      const choice = candidates.filter(rule);
      if (choice.length > 0) {
        for (const t of choice[this.rng.nextInt(choice.length)]) t.isConfirmed = false;
        return;
      }
    }
  }

  private assignSectors(groups: ThreatGroup[]): void {
    let lastSector = -1;
    for (const group of groups) {
      const threat = group.external;
      if (!threat) continue;
      const sectors = [THREAT_SECTOR_BLUE, THREAT_SECTOR_WHITE, THREAT_SECTOR_RED].filter((s) => s !== lastSector);
      threat.sector = sectors[this.rng.nextInt(sectors.length)];
      lastSector = threat.sector;
    }
  }
}

function newThreat(turn: number, level: number, position: number): Threat {
  return Object.assign(new Threat(), { time: turn, threatLevel: level, threatPosition: position, isConfirmed: true });
}
