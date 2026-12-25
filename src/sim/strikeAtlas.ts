import type { StrikeAtlas80 } from '../types';

export const strikeAtlas80: StrikeAtlas80 = {
  zones: [
    { zone: 'head-neck', count: 14 },
    { zone: 'torso', count: 18 },
    { zone: 'arms', count: 16 },
    { zone: 'legs', count: 20 },
    { zone: 'vitals', count: 12 }
  ],
  total: 80
};

export function resolveStrikeZone(roll: number): StrikeAtlas80['zones'][number]['zone'] {
  const normalized = ((roll - 1) % 80) + 1;
  let cursor = 0;
  for (const zone of strikeAtlas80.zones) {
    cursor += zone.count;
    if (normalized <= cursor) return zone.zone;
  }
  return 'torso';
}
