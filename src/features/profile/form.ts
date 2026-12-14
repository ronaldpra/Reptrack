import type { ProfileInput } from '@/repositories/profile';
import type {
  Equipment,
  ExperienceLevel,
  LengthUnit,
  Sex,
  TrainingGoal,
  Weekday,
  WeightUnit,
} from '@/types/domain';
import type { UserProfile } from '@/types/models';
import { cmToUnit, formatNumber, kgToUnit, unitToCm, unitToKg } from '@/utils/units';
import { parseNumberInput, RULES, type NumberRule } from '@/utils/validation';

/** Editable form state. Numbers stay as strings until validation. Units = user's display units. */
export type ProfileDraft = {
  name: string;
  age: string;
  height: string;
  bodyWeight: string;
  sex: Sex | null;
  experience: ExperienceLevel | null;
  goal: TrainingGoal | null;
  trainingDays: Weekday[];
  equipment: Equipment[];
};

export type Units = { weight: WeightUnit; length: LengthUnit };

export type DraftField = keyof ProfileDraft;
export type DraftErrors = Partial<Record<DraftField, string>>;

export const EMPTY_DRAFT: ProfileDraft = {
  name: '',
  age: '',
  height: '',
  bodyWeight: '',
  sex: null,
  experience: null,
  goal: null,
  trainingDays: [],
  equipment: [],
};

export function draftFromProfile(profile: UserProfile, units: Units): ProfileDraft {
  return {
    name: profile.name,
    age: profile.age === null ? '' : String(profile.age),
    height:
      profile.heightCm === null ? '' : formatNumber(cmToUnit(profile.heightCm, units.length), 1),
    bodyWeight:
      profile.bodyWeightKg === null
        ? ''
        : formatNumber(kgToUnit(profile.bodyWeightKg, units.weight), 1),
    sex: profile.sex,
    experience: profile.experience,
    goal: profile.goal,
    trainingDays: profile.trainingDays,
    equipment: profile.equipment,
  };
}

/** Converts a storage-unit rule (kg/cm) to the user's display unit for validation messages. */
function ruleIn(rule: NumberRule, convert: (v: number) => number): NumberRule {
  return {
    ...rule,
    min: rule.min === undefined ? undefined : Math.ceil(convert(rule.min)),
    max: rule.max === undefined ? undefined : Math.floor(convert(rule.max)),
  };
}

function optionalNumber(raw: string, rule: NumberRule): { value: number | null; error?: string } {
  if (raw.trim() === '') return { value: null };
  const r = parseNumberInput(raw, rule);
  return r.ok ? { value: r.value } : { value: null, error: r.error };
}

/** Fields grouped by onboarding step. The edit screen validates all of them at once. */
export const STEP_FIELDS: readonly (readonly DraftField[])[] = [
  ['name', 'age', 'sex'],
  ['height', 'bodyWeight'],
  ['experience', 'goal'],
  ['trainingDays', 'equipment'],
];

export function validateDraft(
  draft: ProfileDraft,
  units: Units,
  fields: readonly DraftField[] = STEP_FIELDS.flat(),
): DraftErrors {
  const errors: DraftErrors = {};
  const check = new Set(fields);

  if (check.has('name')) {
    const name = draft.name.trim();
    if (name.length === 0) errors.name = 'Escribe tu nombre';
    else if (name.length > 40) errors.name = 'Máximo 40 caracteres';
  }
  if (check.has('age')) {
    const r = optionalNumber(draft.age, RULES.age);
    if (r.error) errors.age = r.error;
  }
  if (check.has('height')) {
    const r = optionalNumber(
      draft.height,
      ruleIn(RULES.heightCm, (v) => cmToUnit(v, units.length)),
    );
    if (r.error) errors.height = r.error;
  }
  if (check.has('bodyWeight')) {
    const r = optionalNumber(
      draft.bodyWeight,
      ruleIn(RULES.bodyWeightKg, (v) => kgToUnit(v, units.weight)),
    );
    if (r.error) errors.bodyWeight = r.error;
  }
  if (check.has('experience') && !draft.experience) errors.experience = 'Elige tu nivel';
  if (check.has('goal') && !draft.goal) errors.goal = 'Elige un objetivo';
  if (check.has('trainingDays') && draft.trainingDays.length === 0)
    errors.trainingDays = 'Elige al menos un día';
  if (check.has('equipment') && draft.equipment.length === 0)
    errors.equipment = 'Elige al menos un tipo de equipamiento';

  return errors;
}

/**
 * Converts a valid draft into repository input (kg / cm).
 * Throws if the draft has not been validated.
 */
export function draftToInput(draft: ProfileDraft, units: Units): ProfileInput {
  const errors = validateDraft(draft, units);
  if (Object.keys(errors).length > 0 || !draft.experience || !draft.goal) {
    throw new Error('Perfil incompleto');
  }
  const age = optionalNumber(draft.age, RULES.age).value;
  const height = optionalNumber(draft.height, {}).value;
  const weight = optionalNumber(draft.bodyWeight, {}).value;

  return {
    name: draft.name.trim(),
    age,
    heightCm: height === null ? null : unitToCm(height, units.length),
    sex: draft.sex,
    experience: draft.experience,
    goal: draft.goal,
    trainingDays: [...draft.trainingDays].sort((a, b) => a - b),
    equipment: draft.equipment,
    bodyWeightKg: weight === null ? null : unitToKg(weight, units.weight),
  };
}

export function toggleIn<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Re-expresses typed height/weight when the user switches units mid-form. */
export function convertDraftUnits(draft: ProfileDraft, from: Units, to: Units): ProfileDraft {
  const convert = (
    raw: string,
    toStorage: (v: number) => number,
    fromStorage: (v: number) => number,
  ) => {
    const r = parseNumberInput(raw);
    return r.ok ? formatNumber(fromStorage(toStorage(r.value)), 1) : raw;
  };
  return {
    ...draft,
    height:
      from.length === to.length
        ? draft.height
        : convert(
            draft.height,
            (v) => unitToCm(v, from.length),
            (v) => cmToUnit(v, to.length),
          ),
    bodyWeight:
      from.weight === to.weight
        ? draft.bodyWeight
        : convert(
            draft.bodyWeight,
            (v) => unitToKg(v, from.weight),
            (v) => kgToUnit(v, to.weight),
          ),
  };
}
