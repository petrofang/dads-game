import { PRNG } from './prng';

export interface QuizResult {
  tetrahedron: number;
  cube: number;
  tieBreakRoll?: number;
  chosen: 'Tetrahedron' | 'Cube';
}

export function resolveQuiz(answers: boolean[], prng: PRNG): QuizResult {
  if (answers.length !== 8) {
    throw new Error('Quiz must contain exactly 8 binary answers.');
  }

  let tetrahedron = 0;
  let cube = 0;

  for (const answer of answers) {
    if (answer) tetrahedron += 1;
    else cube += 1;
  }

  if (tetrahedron === cube) {
    const tieBreakRoll = prng.nextInt(1, 10);
    return {
      tetrahedron,
      cube,
      tieBreakRoll,
      chosen: tieBreakRoll <= 5 ? 'Tetrahedron' : 'Cube'
    };
  }

  return { tetrahedron, cube, chosen: tetrahedron > cube ? 'Tetrahedron' : 'Cube' };
}
