export type PlatonicSolid =
  | 'Tetrahedron'
  | 'Cube'
  | 'Octahedron'
  | 'Dodecahedron'
  | 'Icosahedron'
  | 'Sphere';

export type VillageName = 'Placeholder Village 1' | 'Placeholder Village 2' | 'Placeholder Village 3';

export interface Village {
  name: VillageName;
  x: number;
  y: number;
  resources: [number, number, number, number, number];
}

export interface WorldSeed {
  value: number;
  villages: Village[];
  deaths: number;
  heirIndex: number;
  marks: string[];
}

export interface GearSlot {
  slot: string;
  item: string;
  locked: boolean;
  cosmetic: boolean;
}

export interface Commander {
  id: string;
  class: string;
  personality: 'steady' | 'reckless' | 'careful';
  approval: number;
  morale: number;
  pawnCount: number;
  gear: GearSlot[];
  abilities: string[];
  preferredAction: 'hold' | 'charge' | 'flank';
}

export interface CascadeNode {
  commanderId: string;
  obeysOrder: boolean;
  resultingAction: 'hold' | 'charge' | 'flank';
  approvalDelta: number;
  reasonIcon: '👍' | '⚠️' | '❌';
}

export interface Play {
  name: string;
  aggression: number;
  timing: number;
  spacing: number;
}

export interface Playbook {
  plays: Play[];
  selectedPlay: number;
}

export interface StrikeAtlas80 {
  zones: {
    zone: 'head-neck' | 'torso' | 'arms' | 'legs' | 'vitals';
    count: number;
  }[];
  total: number;
}

export interface LegacyState {
  age: number;
  maxAge: number;
  illnessRisk: number;
  alive: boolean;
}

export interface SaveState {
  seed: WorldSeed;
  legacy: LegacyState;
  commanders: Commander[];
  speed: 1 | 0.33 | 0.25;
}
