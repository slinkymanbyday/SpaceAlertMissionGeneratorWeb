/*
 * Turns a mission timeline into audio clips and log entries.
 * Ported from EnglishParser.java. GPL-3.0-or-later.
 */
import {
  Announcement,
  ANNOUNCEMENT_PH1_ENDS,
  ANNOUNCEMENT_PH1_ONEMINUTE,
  ANNOUNCEMENT_PH1_START,
  ANNOUNCEMENT_PH1_TWENTYSECS,
  ANNOUNCEMENT_PH2_ENDS,
  ANNOUNCEMENT_PH2_ONEMINUTE,
  ANNOUNCEMENT_PH2_TWENTYSECS,
  ANNOUNCEMENT_PH3_ENDS,
  ANNOUNCEMENT_PH3_ONEMINUTE,
  ANNOUNCEMENT_PH3_TWENTYSECS,
  DataTransfer,
  IncomingData,
  Threat,
  THREAT_SECTOR_BLUE,
  THREAT_SECTOR_RED,
  THREAT_SECTOR_WHITE,
  WhiteNoise,
  WhiteNoiseRestored,
  type MissionEvent,
} from '../generator/events';
import type { EventList } from '../generator/eventList';
import { GRAMMAR, type Element } from './grammar';

export interface TextSpan {
  text: string;
  bold?: boolean;
}

export type LogKind = MissionEvent['kind'] | 'intro';

export interface LogEntry {
  kind: LogKind;
  /** mission time of the event in seconds; absent for intro lines */
  time?: number;
  spans: TextSpan[];
  textColor: string;
  timeColor: string;
  /** extra detail for styling threats */
  threat?: { internal: boolean; serious: boolean; confirmed: boolean; zone?: 'red' | 'white' | 'blue' };
}

export interface Clip {
  /** audio file name */
  audio: string;
  /** earliest start, seconds from mission start */
  start: number;
  /** keep looping until the next clip starts (white noise) */
  loopUntilNext?: boolean;
  /** shown in the log when this clip starts */
  log?: LogEntry;
}

const THREAT_TIMES: Element[] = ['TimeTPlus1', 'TimeTPlus2', 'TimeTPlus3', 'TimeTPlus4', 'TimeTPlus5', 'TimeTPlus6', 'TimeTPlus7', 'TimeTPlus8'];

const ANNOUNCEMENTS: Record<number, Element[]> = {
  [ANNOUNCEMENT_PH1_START]: ['AnnounceBeginFirstPhase'],
  [ANNOUNCEMENT_PH1_ONEMINUTE]: ['AnnounceFirstPhaseEndsInOneMinute'],
  [ANNOUNCEMENT_PH1_TWENTYSECS]: ['AnnounceFirstPhaseEndsInTwentySeconds'],
  [ANNOUNCEMENT_PH1_ENDS]: ['AnnounceFirstPhaseEnds', 'AnnounceSecondPhaseBegins'],
  [ANNOUNCEMENT_PH2_ONEMINUTE]: ['AnnounceSecondPhaseEndsInOneMinute'],
  [ANNOUNCEMENT_PH2_TWENTYSECS]: ['AnnounceSecondPhaseEndsInTwentySeconds'],
  [ANNOUNCEMENT_PH2_ENDS]: ['AnnounceSecondPhaseEnds', 'AnnounceThirdPhaseBegins'],
  [ANNOUNCEMENT_PH3_ONEMINUTE]: ['AnnounceThirdPhaseEndsInOneMinute'],
  [ANNOUNCEMENT_PH3_TWENTYSECS]: ['AnnounceThirdPhaseEndsInTwentySeconds'],
  [ANNOUNCEMENT_PH3_ENDS]: ['AnnounceThirdPhaseEnds'],
};

function zoneOf(threat: Threat): { element: Element; zone: 'red' | 'white' | 'blue' } {
  switch (threat.sector) {
    case THREAT_SECTOR_RED:
      return { element: 'ZoneRed', zone: 'red' };
    case THREAT_SECTOR_WHITE:
      return { element: 'ZoneWhite', zone: 'white' };
    case THREAT_SECTOR_BLUE:
      return { element: 'ZoneBlue', zone: 'blue' };
    default:
      throw new Error(`Unknown threat sector: ${threat.sector}`);
  }
}

function logFor(event: MissionEvent, time: number, spans: TextSpan[]): LogEntry {
  return { kind: event.kind, time, spans, textColor: event.textColor, timeColor: event.timeColor };
}

/** Spoken parts of a threat ("Unconfirmed report. Time T+3. Serious threat. Zone red.") */
function threatElements(threat: Threat): Element[] {
  if (threat.time < 1 || threat.time > 8) {
    throw new Error(`Threat turn out of range: ${threat.time} (expected 1-8)`);
  }
  const parts: Element[] = [];
  if (!threat.isConfirmed) parts.push('UnconfirmedReport');
  parts.push(THREAT_TIMES[threat.time - 1]);
  if (threat.isSerious) parts.push(threat.isInternal ? 'SeriousInternalThreat' : 'SeriousThreat');
  else parts.push(threat.isInternal ? 'InternalThreat' : 'Threat');
  if (!threat.isInternal) parts.push(zoneOf(threat).element);
  return parts;
}

function threatSpans(threat: Threat): TextSpan[] {
  if (threat.time < 1 || threat.time > 8) {
    throw new Error(`Threat turn out of range: ${threat.time} (expected 1-8)`);
  }
  const spans: TextSpan[] = [];
  if (!threat.isConfirmed) spans.push({ text: `[${GRAMMAR.UnconfirmedReport.text}: `, bold: true });
  spans.push({ text: GRAMMAR[THREAT_TIMES[threat.time - 1]].text, bold: true }, { text: '. ' });
  const kind: Element = threat.isSerious
    ? threat.isInternal
      ? 'SeriousInternalThreat'
      : 'SeriousThreat'
    : threat.isInternal
      ? 'InternalThreat'
      : 'Threat';
  spans.push({ text: GRAMMAR[kind].text, bold: threat.isSerious }, { text: '. ' });
  if (!threat.isInternal) spans.push({ text: GRAMMAR[zoneOf(threat).element].text });
  if (!threat.isConfirmed) spans.push({ text: ']', bold: true });
  return spans;
}

export function parseEvent(time: number, event: MissionEvent): Clip[] {
  const clip = (element: Element, log?: LogEntry): Clip => ({ audio: GRAMMAR[element].audio, start: time, log });
  const said = (element: Element) => logFor(event, time, [{ text: GRAMMAR[element].text }]);

  if (event instanceof Threat) {
    const parts = threatElements(event);
    const log = logFor(event, time, threatSpans(event));
    log.threat = {
      internal: event.isInternal,
      serious: event.isSerious,
      confirmed: event.isConfirmed,
      zone: event.isInternal ? undefined : zoneOf(event).zone,
    };
    return [clip('AlertHeader', log), ...parts.map((p) => clip(p)), clip('Repeat'), ...parts.map((p) => clip(p))];
  }
  if (event instanceof DataTransfer) return [clip('DataTransfer', said('DataTransfer'))];
  if (event instanceof IncomingData) return [clip('IncomingData', said('IncomingData'))];
  if (event instanceof WhiteNoise) {
    return [clip('CommunicationsDownHeader', said('CommunicationsDownHeader')), { ...clip('CommunicationsDownNoise'), loopUntilNext: true }];
  }
  if (event instanceof WhiteNoiseRestored) return [clip('CommunicationsDownFooter', said('CommunicationsDownFooter'))];
  if (event instanceof Announcement) {
    const elements = ANNOUNCEMENTS[event.type];
    if (!elements) return [];
    const [first, ...rest] = elements;
    return [clip(first, said(first)), ...rest.map((e) => clip(e))];
  }
  return [];
}

/** All clips of a mission, in play order. */
export function parseMission(list: EventList): Clip[] {
  return list.events.flatMap(({ time, event }) => parseEvent(time, event));
}

export const INTRO_COLOR = '#C7EBFC';

export function introEntry(text: string): LogEntry {
  return { kind: 'intro', spans: [{ text }], textColor: INTRO_COLOR, timeColor: INTRO_COLOR };
}
