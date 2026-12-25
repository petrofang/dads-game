import type { Commander, LegacyState, SaveState, WorldSeed } from '../types';
import { PRNG } from './prng';

const SAVE_KEY = 'placeholder-final-name-save';

export function createWorldSeed(seedValue: number): WorldSeed {
  const prng = new PRNG(seedValue);
  return {
    value: seedValue,
    villages: [
      { name: 'Placeholder Village 1', x: prng.next(), y: prng.next(), resources: [70, 45, 50, 65, 40] },
      { name: 'Placeholder Village 2', x: prng.next(), y: prng.next(), resources: [30, 80, 60, 35, 75] },
      { name: 'Placeholder Village 3', x: prng.next(), y: prng.next(), resources: [55, 35, 80, 40, 50] }
    ],
    deaths: 0,
    heirIndex: 0,
    marks: []
  };
}

export function createLegacy(): LegacyState {
  return { age: 18, maxAge: 70, illnessRisk: 0.02, alive: true };
}

export function createCommanders(): Commander[] {
  return [
    {
      id: 'Placeholder Commander A',
      class: 'Guard',
      personality: 'steady',
      approval: 60,
      morale: 60,
      pawnCount: 6,
      preferredAction: 'hold',
      gear: defaultGear(),
      abilities: ['Brace']
    },
    {
      id: 'Placeholder Commander B',
      class: 'Ranger',
      personality: 'reckless',
      approval: 55,
      morale: 65,
      pawnCount: 5,
      preferredAction: 'charge',
      gear: defaultGear(),
      abilities: ['Rush']
    },
    {
      id: 'Placeholder Commander C',
      class: 'Medic',
      personality: 'careful',
      approval: 65,
      morale: 55,
      pawnCount: 4,
      preferredAction: 'flank',
      gear: defaultGear(),
      abilities: ['Patch']
    }
  ];
}

function defaultGear() {
  return ['Head', 'Body', 'Hands', 'Legs', 'Feet', 'Primary', 'Secondary', 'Accessory'].map((slot) => ({
    slot,
    item: 'None',
    locked: false,
    cosmetic: false
  }));
}

export function tickLife(legacy: LegacyState, years: number, prng: PRNG): LegacyState {
  if (!legacy.alive) return legacy;

  const age = Math.min(legacy.maxAge, legacy.age + years);
  let alive: boolean = legacy.alive;
  const accident = prng.next() < 0.003;
  const illness = prng.next() < legacy.illnessRisk + Math.max(0, (age - 45) * 0.0025);
  if (age >= legacy.maxAge || accident || illness) alive = false;

  return { ...legacy, age, alive };
}

export function advanceHeir(seed: WorldSeed): WorldSeed {
  const nextHeirIndex = seed.heirIndex + 1;
  return {
    ...seed,
    deaths: seed.deaths + 1,
    heirIndex: nextHeirIndex,
    marks: [...seed.marks, `Heir ${nextHeirIndex} at Placeholder Village`]
  };
}

export function saveState(state: SaveState): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

export function loadState(): SaveState | null {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SaveState;
  } catch {
    return null;
  }
}

export function createDefaultState(seedValue = 1337): SaveState {
  return {
    seed: createWorldSeed(seedValue),
    legacy: createLegacy(),
    commanders: createCommanders(),
    speed: 1
  };
}
