import { EXERCISE_CATALOG } from '@/database/seed/catalog';

import {
  applyOrder,
  isLinkedWithNext,
  moveItem,
  normalizeSupersets,
  toggleSupersetWithNext,
} from '../supersets';
import { defaultTargets, formatRest, formatTargets, validateTargets } from '../targets';
import { assignWeekdays, buildRoutineFromTemplate, ROUTINE_TEMPLATES } from '../templates';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

const ALL_IDS = new Set(EXERCISE_CATALOG.map((e) => e.id));
const item = (id: string, g: string | null = null) => ({ id, supersetGroup: g });

describe('templates', () => {
  it('only reference catalogue exercises with matching type', () => {
    const typeById = new Map(EXERCISE_CATALOG.map((e) => [e.id, e.type]));
    for (const t of ROUTINE_TEMPLATES) {
      for (const day of t.days) {
        for (const ex of day.exercises) {
          expect(typeById.get(ex.id)).toBe(ex.type);
        }
      }
    }
  });

  it('assigns weekdays in calendar order and repeats repeatable splits', () => {
    expect(assignWeekdays(3, [4, 0, 2])).toEqual([0, 2, 4]);
    expect(assignWeekdays(4, [1, 3])).toEqual([1, 3, null, null]);

    const ppl = ROUTINE_TEMPLATES.find((t) => t.split === 'push_pull_legs')!;
    const six = buildRoutineFromTemplate(ppl, {
      goal: 'hypertrophy',
      experience: 'intermediate',
      trainingDays: [0, 1, 2, 3, 4, 5],
      availableExerciseIds: ALL_IDS,
    });
    expect(six.days.map((d) => d.name)).toEqual([
      'Push 1',
      'Pull 1',
      'Legs 1',
      'Push 2',
      'Pull 2',
      'Legs 2',
    ]);
    expect(six.days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('skips exercises missing from the library and keeps supersets', () => {
    const arnold = ROUTINE_TEMPLATES.find((t) => t.split === 'arnold')!;
    const r = buildRoutineFromTemplate(arnold, {
      goal: 'strength',
      experience: 'beginner',
      trainingDays: [],
      availableExerciseIds: new Set([...ALL_IDS].filter((id) => id !== 'pull_up')),
    });
    expect(r.days[0]?.exercises.some((e) => e.exerciseId === 'pull_up')).toBe(false);
    const arms = r.days[1]!.exercises;
    expect(arms.filter((e) => e.supersetGroup === 'A').map((e) => e.exerciseId)).toEqual([
      'barbell_curl',
      'skull_crusher',
    ]);
    expect(r.days[0]?.exercises[0]).toMatchObject({ repMin: 3, repMax: 6, targetRir: 3 });
  });
});

describe('targets', () => {
  it('adapts defaults to goal and type', () => {
    expect(defaultTargets('compound', 'hypertrophy', 'intermediate')).toMatchObject({
      repMin: 6,
      repMax: 10,
      targetRir: 2,
    });
    expect(defaultTargets('isolation', 'fat_loss', null).repMax).toBe(15);
  });

  it('validates ranges', () => {
    const ok = { targetSets: 3, repMin: 8, repMax: 12, restSeconds: 90, targetRir: 2 };
    expect(validateTargets(ok)).toEqual({});
    expect(validateTargets({ ...ok, repMax: 6 }).repMax).toBeDefined();
    expect(validateTargets({ ...ok, targetSets: 0 }).targetSets).toBeDefined();
    expect(validateTargets({ ...ok, targetRir: null })).toEqual({});
  });

  it('formats targets and rest', () => {
    expect(formatTargets({ targetSets: 3, repMin: 8, repMax: 12, targetRir: 2 })).toBe(
      '3 × 8–12 · RIR 2',
    );
    expect(formatTargets({ targetSets: 5, repMin: 5, repMax: 5, targetRir: null })).toBe('5 × 5');
    expect(formatRest(90)).toBe('1:30');
    expect(formatRest(120)).toBe('2 min');
    expect(formatRest(45)).toBe('45 s');
  });
});

describe('ordering and supersets', () => {
  it('moves and applies orders', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(applyOrder([item('a'), item('b'), item('c')], ['c', 'a']).map((i) => i.id)).toEqual([
      'c',
      'a',
      'b',
    ]);
  });

  it('links and unlinks with the next exercise', () => {
    let list = [item('a'), item('b'), item('c'), item('d')];
    list = toggleSupersetWithNext(list, 0);
    expect(list.map((i) => i.supersetGroup)).toEqual(['A', 'A', null, null]);
    list = toggleSupersetWithNext(list, 1);
    expect(list.map((i) => i.supersetGroup)).toEqual(['A', 'A', 'A', null]);
    expect(isLinkedWithNext(list, 1)).toBe(true);
    list = toggleSupersetWithNext(list, 0);
    expect(list.map((i) => i.supersetGroup)).toEqual([null, 'A', 'A', null]);
  });

  it('dissolves singletons and splits non-contiguous groups after a move', () => {
    const moved = [item('a', 'A'), item('x'), item('b', 'A'), item('c', 'B'), item('d', 'B')];
    expect(normalizeSupersets(moved).map((i) => i.supersetGroup)).toEqual([
      null,
      null,
      null,
      'A',
      'A',
    ]);
  });
});
