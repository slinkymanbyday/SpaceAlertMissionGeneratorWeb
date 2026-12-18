/*
 * Mission events. Ported from the Space Alert Mission Generator Android app,
 * which is based on JSpaceAlertMissionGenerator (C) 2011 Maximilian Kalus.
 * GPL-3.0-or-later.
 */

export const THREAT_LEVEL_NORMAL = 1;
export const THREAT_LEVEL_SERIOUS = 2;
export const THREAT_POSITION_INTERNAL = 1;
export const THREAT_POSITION_EXTERNAL = 2;
export const THREAT_SECTOR_BLUE = 1;
export const THREAT_SECTOR_WHITE = 2;
export const THREAT_SECTOR_RED = 3;

export type Sector = typeof THREAT_SECTOR_BLUE | typeof THREAT_SECTOR_WHITE | typeof THREAT_SECTOR_RED;

export interface EventBase {
  readonly lengthInSeconds: number;
  readonly timeColor: string;
  readonly textColor: string;
}

export class Threat implements EventBase {
  readonly kind = 'threat';
  readonly lengthInSeconds = 15;
  /** THREAT_LEVEL_NORMAL (1) or THREAT_LEVEL_SERIOUS (2); also its threat points */
  threatLevel = THREAT_LEVEL_NORMAL;
  threatPosition = THREAT_POSITION_EXTERNAL;
  /** 0 for internal threats */
  sector = 0;
  /** turn 1-8 in which the threat appears */
  time = 0;
  isConfirmed = true;

  static internal(time: number, confirmed: boolean, serious: boolean): Threat {
    return Object.assign(new Threat(), {
      time,
      isConfirmed: confirmed,
      threatPosition: THREAT_POSITION_INTERNAL,
      threatLevel: serious ? THREAT_LEVEL_SERIOUS : THREAT_LEVEL_NORMAL,
    });
  }

  static external(time: number, confirmed: boolean, serious: boolean, sector: Sector): Threat {
    return Object.assign(new Threat(), {
      time,
      isConfirmed: confirmed,
      threatPosition: THREAT_POSITION_EXTERNAL,
      threatLevel: serious ? THREAT_LEVEL_SERIOUS : THREAT_LEVEL_NORMAL,
      sector,
    });
  }

  copy(): Threat {
    return Object.assign(new Threat(), {
      threatLevel: this.threatLevel,
      threatPosition: this.threatPosition,
      sector: this.sector,
      time: this.time,
      isConfirmed: this.isConfirmed,
    });
  }

  get isInternal(): boolean {
    return this.threatPosition === THREAT_POSITION_INTERNAL;
  }

  get isSerious(): boolean {
    return this.threatLevel === THREAT_LEVEL_SERIOUS;
  }

  get timeColor(): string {
    if (this.isInternal) return '#4CB847';
    switch (this.sector) {
      case THREAT_SECTOR_BLUE:
        return '#00ADEE';
      case THREAT_SECTOR_RED:
        return '#EE1C25';
      default:
        return '#FFFFFF';
    }
  }

  get textColor(): string {
    return this.isInternal ? '#4CB847' : '#BC8CBF';
  }

  toString(): string {
    return `Threat[turn=${this.time}, level=${this.threatLevel}, position=${this.threatPosition}, sector=${this.sector}, confirmed=${this.isConfirmed}]`;
  }
}

export class DataTransfer implements EventBase {
  readonly kind = 'dataTransfer';
  readonly lengthInSeconds = 15;
  readonly timeColor = '#80A9BC';
  readonly textColor = '#FFF9AD';
  toString() {
    return 'DataTransfer';
  }
}

export class IncomingData implements EventBase {
  readonly kind = 'incomingData';
  readonly lengthInSeconds = 10;
  readonly timeColor = '#80A9BC';
  readonly textColor = '#FFF9AD';
  toString() {
    return 'IncomingData';
  }
}

export class WhiteNoise implements EventBase {
  readonly kind = 'whiteNoise';
  readonly timeColor = '#80A9BC';
  readonly textColor = '#A8A9A8';
  constructor(readonly lengthInSeconds: number) {}
  toString() {
    return `WhiteNoise[${this.lengthInSeconds}s]`;
  }
}

export class WhiteNoiseRestored implements EventBase {
  readonly kind = 'whiteNoiseRestored';
  readonly lengthInSeconds = 5;
  readonly timeColor = '#80A9BC';
  readonly textColor = '#A8A9A8';
  toString() {
    return 'WhiteNoiseRestored';
  }
}

export const ANNOUNCEMENT_PH1_START = 1;
export const ANNOUNCEMENT_PH1_ONEMINUTE = 2;
export const ANNOUNCEMENT_PH1_TWENTYSECS = 3;
export const ANNOUNCEMENT_PH1_ENDS = 4;
export const ANNOUNCEMENT_PH2_ONEMINUTE = 11;
export const ANNOUNCEMENT_PH2_TWENTYSECS = 12;
export const ANNOUNCEMENT_PH2_ENDS = 13;
export const ANNOUNCEMENT_PH3_ONEMINUTE = 21;
export const ANNOUNCEMENT_PH3_TWENTYSECS = 22;
export const ANNOUNCEMENT_PH3_ENDS = 23;

const ANNOUNCEMENT_LENGTHS: Record<number, number> = {
  [ANNOUNCEMENT_PH1_START]: 10,
  [ANNOUNCEMENT_PH1_ONEMINUTE]: 5,
  [ANNOUNCEMENT_PH1_TWENTYSECS]: 5,
  [ANNOUNCEMENT_PH1_ENDS]: 10,
  [ANNOUNCEMENT_PH2_ONEMINUTE]: 5,
  [ANNOUNCEMENT_PH2_TWENTYSECS]: 5,
  [ANNOUNCEMENT_PH2_ENDS]: 10,
  [ANNOUNCEMENT_PH3_ONEMINUTE]: 5,
  [ANNOUNCEMENT_PH3_TWENTYSECS]: 5,
  [ANNOUNCEMENT_PH3_ENDS]: 10,
};

export class Announcement implements EventBase {
  readonly kind = 'announcement';
  readonly timeColor = '#80A9BC';
  readonly textColor = '#C7EBFC';
  constructor(readonly type: number) {}
  get lengthInSeconds(): number {
    const length = ANNOUNCEMENT_LENGTHS[this.type];
    if (length === undefined) throw new Error(`Unknown announcement type: ${this.type}`);
    return length;
  }
  toString() {
    return `Announcement[${this.type}]`;
  }
}

export type MissionEvent = Threat | DataTransfer | IncomingData | WhiteNoise | WhiteNoiseRestored | Announcement;
