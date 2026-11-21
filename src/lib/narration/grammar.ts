/*
 * English narration: log text and audio file for each spoken element.
 * Ported from DefaultGrammar.java. GPL-3.0-or-later.
 */

export const GRAMMAR = {
  CommunicationsDownHeader: { text: 'Communications Down', audio: 'communications_down' },
  CommunicationsDownNoise: { text: 'White Noise', audio: 'white_noise' },
  CommunicationsDownFooter: { text: 'Communications Restored', audio: 'communications_restored' },
  AnnounceBeginFirstPhase: { text: 'Enemy activity detected. Please begin 1st phase.', audio: 'begin_first_phase' },
  AnnounceFirstPhaseEndsInOneMinute: { text: '1st phase ends in 60 seconds', audio: 'first_phase_ends_in_1_minute' },
  AnnounceFirstPhaseEndsInTwentySeconds: { text: '1st phase ends in 20 seconds', audio: 'first_phase_ends_in_20_seconds' },
  AnnounceFirstPhaseEnds: { text: '1st phase ends in 5, 4, 3, 2, 1... 2nd phase begins.', audio: 'first_phase_ends' },
  AnnounceSecondPhaseBegins: { text: '2nd phase begins', audio: 'second_phase_begins' },
  AnnounceSecondPhaseEndsInOneMinute: { text: '2nd phase ends in 60 seconds', audio: 'second_phase_ends_in_1_minute' },
  AnnounceSecondPhaseEndsInTwentySeconds: { text: '2nd phase ends in 20 seconds', audio: 'second_phase_ends_in_20_seconds' },
  AnnounceSecondPhaseEnds: { text: '2nd phase ends in 5, 4, 3, 2, 1... 3rd phase begins.', audio: 'second_phase_ends' },
  AnnounceThirdPhaseBegins: { text: '3rd phase begins', audio: 'third_phase_begins' },
  AnnounceThirdPhaseEndsInOneMinute: { text: 'Operation ends in 60 seconds', audio: 'operation_ends_in_1_minute' },
  AnnounceThirdPhaseEndsInTwentySeconds: { text: 'Operation ends in 20 seconds', audio: 'operation_ends_in_20_seconds' },
  AnnounceThirdPhaseEnds: { text: 'Operation ends in 5, 4, 3, 2, 1. Mission complete.', audio: 'operation_ends' },
  IncomingData: { text: 'Incoming Data', audio: 'incoming_data' },
  DataTransfer: { text: 'Data transfer. Data transfer in 5, 4, 3, 2, 1.', audio: 'data_transfer' },
  AlertHeader: { text: 'Alert!', audio: 'alert' },
  InternalThreat: { text: 'Internal Threat', audio: 'internal_threat' },
  SeriousInternalThreat: { text: 'Serious Internal Threat', audio: 'serious_internal_threat' },
  Repeat: { text: 'Repeat', audio: 'repeat' },
  UnconfirmedReport: { text: 'Unconfirmed Report', audio: 'unconfirmed_report' },
  TimeTPlus1: { text: 'Time T+1', audio: 'time_t_plus_1' },
  TimeTPlus2: { text: 'Time T+2', audio: 'time_t_plus_2' },
  TimeTPlus3: { text: 'Time T+3', audio: 'time_t_plus_3' },
  TimeTPlus4: { text: 'Time T+4', audio: 'time_t_plus_4' },
  TimeTPlus5: { text: 'Time T+5', audio: 'time_t_plus_5' },
  TimeTPlus6: { text: 'Time T+6', audio: 'time_t_plus_6' },
  TimeTPlus7: { text: 'Time T+7', audio: 'time_t_plus_7' },
  TimeTPlus8: { text: 'Time T+8', audio: 'time_t_plus_8' },
  RedAlertLevel1: { text: '', audio: 'red_alert_1' },
  Threat: { text: 'Threat', audio: 'threat' },
  SeriousThreat: { text: 'Serious Threat', audio: 'serious_threat' },
  ZoneBlue: { text: 'Zone Blue', audio: 'zone_blue' },
  ZoneWhite: { text: 'Zone White', audio: 'zone_white' },
  ZoneRed: { text: 'Zone Red', audio: 'zone_red' },
} as const satisfies Record<string, { text: string; audio: string }>;

export type Element = keyof typeof GRAMMAR;

/** Every audio file the narration uses (without extension). */
export const AUDIO_FILES: readonly string[] = [...new Set(Object.values(GRAMMAR).map((g) => g.audio))];

export const AMBIENCE_AUDIO = GRAMMAR.RedAlertLevel1.audio;

export function audioUrl(name: string): string {
  return `${import.meta.env.BASE_URL}audio/${name}.mp3`;
}
