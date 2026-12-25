import { describe, expect, it } from 'vitest';
import { runCascade } from '../src/sim/commander';
import { PRNG } from '../src/sim/prng';
import { resolveQuiz } from '../src/sim/quiz';
import { advanceHeir, createWorldSeed } from '../src/sim/world';

describe('deterministic world seed', () => {
  it('creates same villages for same seed', () => {
    const a = createWorldSeed(4242);
    const b = createWorldSeed(4242);
    expect(a).toEqual(b);
  });
});

describe('8-question tie break', () => {
  it('uses d10 for 4-4 tie', () => {
    const answers = [true, false, true, false, true, false, true, false];
    const result = resolveQuiz(answers, new PRNG(1));
    expect(result.tetrahedron).toBe(4);
    expect(result.cube).toBe(4);
    expect(result.tieBreakRoll).toBeGreaterThanOrEqual(1);
    expect(result.tieBreakRoll).toBeLessThanOrEqual(10);
    expect(['Tetrahedron', 'Cube']).toContain(result.chosen);
  });
});

describe('commander disobedience', () => {
  it('swaps to preferred action when approval drops below threshold', () => {
    const { updated, event } = runCascade(
      {
        id: 'Placeholder Commander B',
        class: 'Ranger',
        personality: 'reckless',
        approval: 31,
        morale: 50,
        pawnCount: 5,
        preferredAction: 'charge',
        gear: [],
        abilities: []
      },
      'hold',
      false,
      30
    );
    expect(updated.approval).toBeLessThan(30);
    expect(event.obeysOrder).toBe(false);
    expect(event.resultingAction).toBe('charge');
  });
});

describe('heir transition', () => {
  it('keeps world and increments lineage markers', () => {
    const start = createWorldSeed(77);
    const next = advanceHeir(start);
    expect(next.value).toBe(start.value);
    expect(next.villages).toEqual(start.villages);
    expect(next.deaths).toBe(1);
    expect(next.heirIndex).toBe(1);
    expect(next.marks[0]).toContain('Heir 1');
  });
});
