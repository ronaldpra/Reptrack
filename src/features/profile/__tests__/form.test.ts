import {
  convertDraftUnits,
  draftToInput,
  EMPTY_DRAFT,
  STEP_FIELDS,
  validateDraft,
  type ProfileDraft,
} from '../form';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

const KG = { weight: 'kg', length: 'cm' } as const;
const LB = { weight: 'lb', length: 'in' } as const;

const VALID: ProfileDraft = {
  ...EMPTY_DRAFT,
  name: 'Ana',
  age: '28',
  height: '165',
  bodyWeight: '60,5',
  experience: 'beginner',
  goal: 'strength',
  trainingDays: [4, 0, 2],
  equipment: ['dumbbell'],
};

describe('profile form', () => {
  it('validates only the fields of the current step', () => {
    expect(validateDraft(EMPTY_DRAFT, KG, STEP_FIELDS[0])).toEqual({ name: 'Escribe tu nombre' });
    expect(Object.keys(validateDraft(EMPTY_DRAFT, KG, STEP_FIELDS[3]))).toEqual([
      'trainingDays',
      'equipment',
    ]);
  });

  it('accepts empty optional numbers but rejects out-of-range ones', () => {
    expect(validateDraft({ ...VALID, age: '', height: '' }, KG)).toEqual({});
    expect(validateDraft({ ...VALID, height: '300' }, KG).height).toBe('Máximo 250');
    expect(validateDraft({ ...VALID, age: '25.5' }, KG).age).toBeDefined();
  });

  it('validates bounds in the display unit', () => {
    // 20–400 kg ≈ 45–881 lb
    expect(validateDraft({ ...VALID, bodyWeight: '40' }, LB).bodyWeight).toBe('Mínimo 45');
    expect(validateDraft({ ...VALID, bodyWeight: '180', height: '70' }, LB)).toEqual({});
  });

  it('converts display units to kg/cm and sorts days', () => {
    const input = draftToInput(VALID, KG);
    expect(input).toMatchObject({ bodyWeightKg: 60.5, heightCm: 165, trainingDays: [0, 2, 4] });

    const imperial = draftToInput({ ...VALID, bodyWeight: '180', height: '70' }, LB);
    expect(imperial.bodyWeightKg).toBeCloseTo(81.65, 2);
    expect(imperial.heightCm).toBeCloseTo(177.8, 1);
  });

  it('refuses to convert an invalid draft', () => {
    expect(() => draftToInput(EMPTY_DRAFT, KG)).toThrow();
  });
});

describe('convertDraftUnits', () => {
  it('converts typed values and leaves invalid text untouched', () => {
    const out = convertDraftUnits({ ...VALID, bodyWeight: '100', height: 'abc' }, KG, LB);
    expect(out.bodyWeight).toBe('220.5');
    expect(out.height).toBe('abc');
  });
});
