import { describe, expect, it } from 'vitest';
import { Threat, THREAT_SECTOR_RED, WhiteNoise } from '../src/lib/generator/events';
import { EventList } from '../src/lib/generator/eventList';
import { MISSION_TYPES, buildMission } from '../src/lib/generator/missionTypes';
import { AUDIO_FILES } from '../src/lib/narration/grammar';
import { parseEvent, parseMission } from '../src/lib/narration/parser';
import { buildSchedule, formatClock } from '../src/lib/player/timeline';

const shippedAudio = Object.keys(import.meta.glob('/public/audio/*.mp3')).map((p) => p.replace(/^.*\/(.*)\.mp3$/, '$1'));

const text = (spans: { text: string }[]) => spans.map((s) => s.text).join('');

describe('narration', () => {
  it('reads a threat as in the app: alert, details, repeat, details', () => {
    const clips = parseEvent(120, Threat.external(3, false, true, THREAT_SECTOR_RED));
    expect(clips.map((c) => c.audio)).toEqual([
      'alert',
      'unconfirmed_report',
      'time_t_plus_3',
      'serious_threat',
      'zone_red',
      'repeat',
      'unconfirmed_report',
      'time_t_plus_3',
      'serious_threat',
      'zone_red',
    ]);
    expect(clips.every((c) => c.start === 120)).toBe(true);
    expect(text(clips[0].log!.spans)).toBe('[Unconfirmed Report: Time T+3. Serious Threat. Zone Red]');
    expect(clips.slice(1).every((c) => !c.log)).toBe(true);
  });

  it('loops white noise until the next clip', () => {
    const clips = parseEvent(50, new WhiteNoise(12));
    expect(clips.map((c) => [c.audio, !!c.loopUntilNext])).toEqual([
      ['communications_down', false],
      ['white_noise', true],
    ]);
  });

  it('has an audio file for every clip of every mission', () => {
    for (const type of MISSION_TYPES) {
      const built = buildMission(type, { resolveUnconfirmed: false, players: 5, compressTime: false }, {
        mode: 'DOUBLE_ACTION',
        players: 5,
        resolveUnconfirmed: false,
        threatLevel: 12,
        missionLength: 810,
        incomingData: [2, 3],
        dataTransfers: [5, 7],
      });
      for (const clip of parseMission(built.events)) expect(AUDIO_FILES).toContain(clip.audio);
    }
    for (const name of AUDIO_FILES) expect(shippedAudio, name).toContain(name);
  });
});

describe('schedule', () => {
  it('waits for the previous clip and fills gaps with ambience', () => {
    const list = new EventList();
    list.addPhaseEvents(240, 210, 150);
    list.addWhiteNoiseEvents(100, 12);
    const schedule = buildSchedule(parseMission(list), () => 3);
    let cursor = 0;
    for (const clip of schedule.clips) {
      expect(clip.start).toBeGreaterThanOrEqual(cursor);
      cursor = clip.end;
    }
    const noise = schedule.clips.find((c) => c.audio === 'white_noise')!;
    expect(noise.loop).toBe(true);
    // header at 100 takes 3s, the noise loops until "communications restored" at 112
    expect(noise.start).toBe(103);
    expect(noise.end).toBe(112);
    expect(schedule.gaps.length).toBeGreaterThan(0);
    expect(schedule.gaps.every((g) => g.end > g.start)).toBe(true);
    expect(schedule.end).toBe(schedule.clips[schedule.clips.length - 1].end);
  });

  it('formats the clock like the app', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65.9)).toBe('1:05');
    expect(formatClock(600)).toBe('10:00');
  });
});
