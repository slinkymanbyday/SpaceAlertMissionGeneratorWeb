import { describe, expect, it } from 'vitest';
import { EventList } from '../src/lib/generator/eventList';
import { DataTransfer, IncomingData, Threat, WhiteNoise } from '../src/lib/generator/events';

const standardList = () => {
  const list = new EventList();
  list.addPhaseEvents(240, 210, 150);
  return list;
};

describe('EventList', () => {
  it('sets the mission end from the phase events', () => {
    expect(standardList().missionEnd).toBe(600);
    const two = new EventList();
    two.addPhaseEvents(255, 170);
    expect(two.missionEnd).toBe(425);
  });

  it('rejects an event overlapping the final announcement', () => {
    expect(standardList().addEvent(588, new DataTransfer())).toBe(false);
  });

  it('rejects negative times', () => {
    expect(standardList().addEvent(-5, new IncomingData())).toBe(false);
  });

  it('rejects overlap with earlier and later events', () => {
    const list = standardList();
    expect(list.addEvent(300, new DataTransfer())).toBe(true);
    expect(list.addEvent(305, new IncomingData())).toBe(false);
    expect(list.addEvent(295, new IncomingData())).toBe(false);
    expect(list.addEvent(300, new IncomingData())).toBe(false);
  });

  it('accepts back to back events', () => {
    const list = standardList();
    expect(list.addEvent(300, new DataTransfer())).toBe(true);
    expect(list.addEvent(315, new IncomingData())).toBe(true);
    expect(list.addEvent(290, new IncomingData())).toBe(true);
  });

  it('rejects white noise near the end', () => {
    expect(standardList().addWhiteNoiseEvents(580, 10)).toBe(false);
  });

  it('keeps the mission end when copied', () => {
    expect(EventList.copyOf(standardList()).missionEnd).toBe(600);
  });

  it('resolves unconfirmed reports for the player count', () => {
    const make = () => {
      const list = standardList();
      list.addEvent(20, Threat.external(1, false, false, 1));
      list.addEvent(60, Threat.external(2, true, false, 2));
      return list;
    };
    const five = make();
    five.stompUnconfirmedReports(true);
    expect(five.events.filter((e) => e.event instanceof Threat).map((e) => (e.event as Threat).isConfirmed)).toEqual([true, true]);
    const four = make();
    four.stompUnconfirmedReports(false);
    expect(four.events.filter((e) => e.event instanceof Threat)).toHaveLength(1);
  });

  it('compresses time without gaps and clamps white noise', () => {
    const list = standardList();
    list.addWhiteNoiseEvents(100, 15);
    list.compressTime();
    let next = 0;
    for (const { time, event } of list.events) {
      expect(time).toBe(next);
      if (event instanceof WhiteNoise) expect(event.lengthInSeconds).toBe(4);
      next += event.lengthInSeconds;
    }
  });
});
