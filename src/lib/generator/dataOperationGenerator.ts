/*
 * How many data transfers and incoming data each phase gets, and the white
 * noise chunks. Ported from DataOperationGenerator.kt and WhiteNoise.kt.
 * GPL-3.0-or-later.
 */
import type { MissionPreferences } from './missionPreferences';
import { profileOf } from './missionPreferences';
import { randomIn, shuffled, type IntRange, type Rng } from './rng';

export interface DataOperationsBundle {
  incomingData: [number, number, number];
  dataTransfers: [number, number, number];
  success: boolean;
}

const MIN_INCOMING_DATA_TOTAL = 1;
const MIN_DATA_TRANSFER_TOTAL = 1;

export function generateDataOperations(prefs: MissionPreferences, rng: Rng): DataOperationsBundle {
  const profile = profileOf(prefs);
  const incomingData = randomIn(rng, prefs.incomingDataRange);
  const dataTransfers = randomIn(rng, prefs.dataTransferRange);
  // phase 3 has no threats, so it takes data transfers beyond the profile first;
  // incoming data is mostly kept out of phase 3, as in the built-in missions
  const bundle: DataOperationsBundle = {
    dataTransfers: spread(rng, dataTransfers, profile.dataTransfersPerPhase, [2, 0, 1]),
    incomingData: spread(rng, incomingData, profile.incomingDataPerPhase, [0, 1, 2]),
    success: false,
  };
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  if (sum(bundle.incomingData) < MIN_INCOMING_DATA_TOTAL || sum(bundle.dataTransfers) < MIN_DATA_TRANSFER_TOTAL) {
    return bundle;
  }
  return { ...bundle, success: true };
}

/**
 * Spreads `total` over the three phases: first each phase's minimum, then
 * evenly up to each phase's maximum, then anything left in `overflowOrder`.
 */
export function spread(
  rng: Rng,
  total: number,
  ranges: readonly IntRange[],
  overflowOrder: readonly number[],
): [number, number, number] {
  const counts: [number, number, number] = [0, 0, 0];
  let left = total;
  for (const phase of shuffled(rng, [0, 1, 2])) {
    const n = Math.min(ranges[phase][0], left);
    counts[phase] += n;
    left -= n;
  }
  while (left > 0) {
    const open = [0, 1, 2].filter((p) => counts[p] < ranges[p][1]);
    if (open.length === 0) break;
    const fewest = Math.min(...open.map((p) => counts[p]));
    const emptiest = open.filter((p) => counts[p] === fewest);
    counts[emptiest[rng.nextInt(emptiest.length)]]++;
    left--;
  }
  let next = 0;
  while (left > 0 && overflowOrder.length > 0) {
    counts[overflowOrder[next++ % overflowOrder.length]]++;
    left--;
  }
  return counts;
}

/**
 * Splits a random total white noise time into chunks of 9-20 seconds. A
 * leftover shorter than the minimum chunk is added to an earlier chunk, or
 * evened out with the last chunk when no chunk has room for it.
 */
export function generateWhiteNoiseChunks(
  rng: Rng,
  totalRange: IntRange,
  chunkRange: IntRange = [9, 20],
): number[] {
  let time = randomIn(rng, totalRange);
  const chunks: number[] = [];
  while (time > 0) {
    const chunk = randomIn(rng, chunkRange);
    if (chunk < time) {
      chunks.push(chunk);
      time -= chunk;
      continue;
    }
    // the rest of the time fits in this chunk
    if (time >= chunkRange[0] || chunks.length === 0) {
      chunks.push(time);
    } else {
      // too short for a chunk of its own: add it to the last chunk that stays
      // within the maximum
      let merged = false;
      for (let i = chunks.length - 1; i >= 0; i--) {
        if (chunks[i] + time <= chunkRange[1]) {
          chunks[i] += time;
          merged = true;
          break;
        }
      }
      if (!merged) {
        // no chunk has room: share the last chunk and the leftover between two
        // chunks, so neither is too long nor a blackout of a second or two.
        // Together they exceed the maximum, so both halves reach the minimum
        // as long as it is at most half of the maximum + 1 (9-20 is fine)
        const both = chunks.pop()! + time;
        const half = Math.trunc(both / 2);
        chunks.push(both - half, half);
      }
    }
    time = 0;
  }
  return chunks;
}
