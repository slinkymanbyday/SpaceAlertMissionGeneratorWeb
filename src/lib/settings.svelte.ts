/*
 * User settings, saved in localStorage. Defaults and ranges match the Android
 * app's New Mission screen.
 */
import { maxThreatLevel, MISSION_MODES, PROFILES, type MissionMode } from './generator/missionProfile';
import type { RandomMissionSettings } from './generator/missionPreferences';
import type { PlayOptions } from './generator/missionTypes';
import type { IntRange } from './generator/rng';

export type Theme = 'auto' | 'light' | 'dark';

export interface Settings {
  missionId: string;
  theme: Theme;
  resolveUnconfirmed: boolean;
  players: number;
  compressTime: boolean;
  logColors: boolean;
  mode: MissionMode;
  missionLength: number;
  threatLevel: number;
  incomingData: [number, number];
  dataTransfers: [number, number];
}

export const LIMITS = {
  players: [1, 5],
  missionLength: [540, 840],
  missionLengthStep: 30,
  incomingData: [1, 6],
  dataTransfers: [1, 10],
} as const;

const STORAGE_KEY = 'sa-mission-generator:settings:v1';

export function modeDefaults(mode: MissionMode): Pick<Settings, 'missionLength' | 'threatLevel' | 'incomingData' | 'dataTransfers'> {
  const p = PROFILES[mode];
  return {
    missionLength: p.defaultMissionLength,
    threatLevel: p.defaultThreatLevel,
    incomingData: [...p.defaultIncomingData],
    dataTransfers: [...p.defaultDataTransfers],
  };
}

export function defaultSettings(): Settings {
  return {
    missionId: 'random',
    theme: 'auto',
    resolveUnconfirmed: true,
    players: 5,
    compressTime: false,
    logColors: true,
    mode: 'STANDARD',
    ...modeDefaults('STANDARD'),
  };
}

const clamp = (v: unknown, [lo, hi]: readonly [number, number], fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback;

function clampRange(v: unknown, limits: IntRange, fallback: [number, number]): [number, number] {
  if (!Array.isArray(v) || v.length !== 2) return fallback;
  const a = clamp(v[0], limits, fallback[0]);
  const b = clamp(v[1], limits, fallback[1]);
  return [Math.min(a, b), Math.max(a, b)];
}

/** Repairs anything stored by an older version or edited by hand. */
export function sanitize(raw: unknown): Settings {
  const d = defaultSettings();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const mode = MISSION_MODES.includes(r.mode as MissionMode) ? (r.mode as MissionMode) : d.mode;
  const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
  return {
    missionId: typeof r.missionId === 'string' ? r.missionId : d.missionId,
    theme: r.theme === 'light' || r.theme === 'dark' ? r.theme : 'auto',
    resolveUnconfirmed: bool(r.resolveUnconfirmed, d.resolveUnconfirmed),
    players: clamp(r.players, LIMITS.players, d.players),
    compressTime: bool(r.compressTime, d.compressTime),
    logColors: bool(r.logColors, d.logColors),
    mode,
    missionLength:
      Math.round(clamp(r.missionLength, LIMITS.missionLength, PROFILES[mode].defaultMissionLength) / LIMITS.missionLengthStep) *
      LIMITS.missionLengthStep,
    threatLevel: clamp(r.threatLevel, [1, maxThreatLevel(mode)], PROFILES[mode].defaultThreatLevel),
    incomingData: clampRange(r.incomingData, LIMITS.incomingData, [...PROFILES[mode].defaultIncomingData]),
    dataTransfers: clampRange(r.dataTransfers, LIMITS.dataTransfers, [...PROFILES[mode].defaultDataTransfers]),
  };
}

function load(): Settings {
  try {
    const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
    return stored ? sanitize(JSON.parse(stored)) : defaultSettings();
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(value: Settings): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // storage unavailable (private mode); settings last for this visit only
  }
}

export const settings = $state<Settings>(load());

/** Switches the random mission style and fills in its usual values. */
export function applyMode(mode: MissionMode): void {
  settings.mode = mode;
  Object.assign(settings, modeDefaults(mode));
}

export function playOptions(s: Settings): PlayOptions {
  return { resolveUnconfirmed: s.resolveUnconfirmed, players: s.players, compressTime: s.compressTime };
}

export function randomMissionSettings(s: Settings): RandomMissionSettings {
  return {
    mode: s.mode,
    players: s.players,
    resolveUnconfirmed: s.resolveUnconfirmed,
    threatLevel: s.threatLevel,
    missionLength: s.missionLength,
    incomingData: [...s.incomingData],
    dataTransfers: [...s.dataTransfers],
  };
}
