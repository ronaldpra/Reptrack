import type { Exercise } from '@/types/models';

import { filterExercises, normalizeText } from '../filter';
import { EMPTY_EXERCISE_DRAFT, exerciseDraftToInput, validateExerciseDraft } from '../form';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

function ex(partial: Partial<Exercise> & Pick<Exercise, 'id' | 'name'>): Exercise {
  return {
    altName: null,
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    equipment: 'barbell',
    exerciseType: 'compound',
    description: null,
    instructions: null,
    tips: null,
    commonMistakes: null,
    imageUri: null,
    isCustom: false,
    createdAt: '',
    updatedAt: '',
    ...partial,
  };
}

const LIST = [
  ex({ id: '1', name: 'Aperturas con mancuernas', equipment: 'dumbbell' }),
  ex({ id: '2', name: 'Curl con barra', primaryMuscle: 'biceps', secondaryMuscles: ['forearms'] }),
  ex({
    id: '3',
    name: 'Extensión de tríceps en polea',
    altName: 'Triceps Pushdown',
    primaryMuscle: 'triceps',
    equipment: 'cable',
  }),
  ex({ id: '4', name: 'Press de banca con barra', secondaryMuscles: ['triceps'] }),
];

describe('filterExercises', () => {
  it('normalizes accents and case', () => {
    expect(normalizeText('  Extensión TRÍCEPS ')).toBe('extension triceps');
  });

  it('matches every token across name, alt name, muscle and equipment', () => {
    expect(
      filterExercises(LIST, { query: 'triceps polea', muscle: null, equipment: null }),
    ).toEqual([LIST[2]]);
    expect(filterExercises(LIST, { query: 'pushdown', muscle: null, equipment: null })).toEqual([
      LIST[2],
    ]);
  });

  it('ranks name-prefix matches first', () => {
    const r = filterExercises(LIST, { query: 'press', muscle: null, equipment: null });
    expect(r[0]?.id).toBe('4');
  });

  it('filters by muscle (optionally secondary) and equipment', () => {
    expect(
      filterExercises(LIST, { query: '', muscle: 'triceps', equipment: null }).map((e) => e.id),
    ).toEqual(['3']);
    expect(
      filterExercises(LIST, {
        query: '',
        muscle: 'triceps',
        equipment: null,
        includeSecondary: true,
      }).map((e) => e.id),
    ).toEqual(['3', '4']);
    expect(
      filterExercises(LIST, { query: '', muscle: null, equipment: 'dumbbell' }).map((e) => e.id),
    ).toEqual(['1']);
  });
});

describe('exercise form', () => {
  it('requires name, muscle, equipment and type', () => {
    expect(Object.keys(validateExerciseDraft(EMPTY_EXERCISE_DRAFT)).sort()).toEqual([
      'equipment',
      'exerciseType',
      'name',
      'primaryMuscle',
    ]);
  });

  it('cleans text and drops the primary muscle from secondaries', () => {
    const input = exerciseDraftToInput({
      ...EMPTY_EXERCISE_DRAFT,
      name: '  Remo pendlay ',
      primaryMuscle: 'back',
      secondaryMuscles: ['back', 'biceps'],
      equipment: 'barbell',
      exerciseType: 'compound',
      instructions: ' Paso 1 \n\n  Paso 2 ',
      tips: '   ',
    });
    expect(input).toMatchObject({
      name: 'Remo pendlay',
      secondaryMuscles: ['biceps'],
      instructions: 'Paso 1\nPaso 2',
      tips: null,
      altName: null,
    });
  });
});
