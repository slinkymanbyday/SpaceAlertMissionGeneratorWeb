/* Builds the selected mission from the settings and hands it to the player. */
import { MISSION_MODE_LABELS } from './generator/missionProfile';
import { buildMission, missionById } from './generator/missionTypes';
import { introEntry, parseMission, type LogEntry } from './narration/parser';
import { player } from './player/missionPlayer.svelte';
import { playOptions, randomMissionSettings, type Settings } from './settings.svelte';

export function loadSelectedMission(s: Settings): void {
  const type = missionById(s.missionId);
  const built = buildMission(type, playOptions(s), randomMissionSettings(s));

  const intro: LogEntry[] = [];
  if (type.introduction) intro.push(introEntry(type.introduction));
  if (s.resolveUnconfirmed) intro.push(introEntry(`Unconfirmed reports adjusted for ${s.players} player${s.players === 1 ? '' : 's'}`));
  if (s.compressTime) intro.push(introEntry('Time compressed: no gaps between events'));
  if (built.fellBack) intro.push(introEntry('These settings could not produce a mission, so the closest possible mission was made instead.'));

  const subtitle = type.build
    ? undefined
    : `${MISSION_MODE_LABELS[s.mode]} · threat ${s.threatLevel} · seed ${built.seed}`;
  player.load({ title: type.name, subtitle, clips: parseMission(built.events), intro });
}
