import type { WorkoutSet } from '@/types/models';

import {
  parseDraftLoose,
  resolveSet,
  restAfterSet,
  suggestionFor,
  weightToInput,
} from '../setInput';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

const ws = (weightKg: number | null, reps: number | null): WorkoutSet => ({
  id: 'x',
  workoutExerciseId: 'we',
  position: 0,
  setType: 'working',
  weightKg,
  reps,
  rir: null,
  isCompleted: weightKg !== null,
  completedAt: null,
});

const prev = [
  { weightKg: 60, reps: 10, rir: 2, setType: 'working' as const },
  { weightKg: 60, reps: 9, rir: 1, setType: 'working' as const },
];

describe('suggestionFor', () => {
  it('prefers the same set of the last session, then its last set', () => {
    expect(suggestionFor(1, [], prev)).toEqual({ weightKg: 60, reps: 9 });
    expect(suggestionFor(3, [], prev)).toEqual({ weightKg: 60, reps: 9 });
  });

  it('falls back to the previous set of this session, never invents reps', () => {
    expect(suggestionFor(1, [ws(80, 5), ws(null, null)], undefined)).toEqual({
      weightKg: 80,
      reps: 5,
    });
    expect(suggestionFor(0, [], undefined)).toEqual({ weightKg: null, reps: null });
  });
});

describe('resolveSet', () => {
  const empty = { weight: '', reps: '', rir: '' };

  it('uses the suggestion for empty fields', () => {
    expect(resolveSet(empty, { weightKg: 60, reps: 10 }, 'kg')).toEqual({
      ok: true,
      weightKg: 60,
      reps: 10,
      rir: null,
    });
  });

  it('requires values when there is nothing to suggest', () => {
    expect(resolveSet(empty, { weightKg: null, reps: null }, 'kg')).toMatchObject({
      ok: false,
      field: 'weight',
    });
    expect(
      resolveSet({ ...empty, weight: '50' }, { weightKg: null, reps: null }, 'kg'),
    ).toMatchObject({
      ok: false,
      field: 'reps',
    });
  });

  it('converts pounds and validates fields', () => {
    const r = resolveSet(
      { weight: '135', reps: '8', rir: '2' },
      { weightKg: null, reps: null },
      'lb',
    );
    expect(r).toEqual({ ok: true, weightKg: 61.23, reps: 8, rir: 2 });
    expect(
      resolveSet({ weight: '60', reps: '8.5', rir: '' }, { weightKg: null, reps: null }, 'kg'),
    ).toMatchObject({
      ok: false,
      field: 'reps',
    });
    expect(
      resolveSet({ weight: '60', reps: '8', rir: '11' }, { weightKg: null, reps: null }, 'kg'),
    ).toMatchObject({
      ok: false,
      field: 'rir',
    });
    expect(
      resolveSet({ weight: '60', reps: '0', rir: '' }, { weightKg: null, reps: null }, 'kg').ok,
    ).toBe(false);
  });

  it('formats stored kg for inputs', () => {
    expect(weightToInput(61.23, 'kg')).toBe('61.23');
    expect(weightToInput(null, 'kg')).toBe('');
  });
});

describe('restAfterSet', () => {
  const list = [
    { id: 'a', supersetGroup: null, restSeconds: 150 },
    { id: 'b', supersetGroup: 'A', restSeconds: 60 },
    { id: 'c', supersetGroup: 'A', restSeconds: 90 },
    { id: 'd', supersetGroup: null, restSeconds: null },
  ];
  it('skips rest inside a superset and uses the longest at its end', () => {
    expect(restAfterSet(list, 'a', 120)).toBe(150);
    expect(restAfterSet(list, 'b', 120)).toBe(0);
    expect(restAfterSet(list, 'c', 120)).toBe(90);
    expect(restAfterSet(list, 'd', 120)).toBe(120);
  });
});

describe('parseDraftLoose', () => {
  it('keeps valid fields and drops invalid ones', () => {
    expect(parseDraftLoose({ weight: '60,5', reps: '8.5', rir: '' }, 'kg')).toEqual({
      weightKg: 60.5,
      reps: null,
      rir: null,
    });
  });
});
