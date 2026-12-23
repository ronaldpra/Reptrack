import type { MeasurementPatch } from '@/repositories/bodyMeasurements';
import type { LengthUnit, WeightUnit } from '@/types/domain';
import type { BodyMeasurement, MeasurementField } from '@/types/models';
import { cmToUnit, formatNumber, kgToUnit, unitToCm, unitToKg } from '@/utils/units';
import { parseNumberInput, RULES, type NumberRule } from '@/utils/validation';

export const MEASUREMENT_FIELDS: readonly {
  key: MeasurementField;
  label: string;
  kind: 'weight' | 'length';
}[] = [
  { key: 'bodyWeightKg', label: 'Peso corporal', kind: 'weight' },
  { key: 'armCm', label: 'Brazo', kind: 'length' },
  { key: 'chestCm', label: 'Pecho', kind: 'length' },
  { key: 'waistCm', label: 'Cintura', kind: 'length' },
  { key: 'hipsCm', label: 'Cadera', kind: 'length' },
  { key: 'thighCm', label: 'Muslo', kind: 'length' },
  { key: 'calfCm', label: 'Gemelo', kind: 'length' },
];

export type Units = { weight: WeightUnit; length: LengthUnit };

export type MeasurementDraft = Record<MeasurementField, string> & { notes: string };
export type MeasurementErrors = Partial<Record<MeasurementField | 'form', string>>;

export const EMPTY_MEASUREMENT: MeasurementDraft = {
  bodyWeightKg: '',
  armCm: '',
  chestCm: '',
  waistCm: '',
  hipsCm: '',
  thighCm: '',
  calfCm: '',
  notes: '',
};

function toDisplay(value: number | null, kind: 'weight' | 'length', units: Units): string {
  if (value === null) return '';
  return formatNumber(
    kind === 'weight' ? kgToUnit(value, units.weight) : cmToUnit(value, units.length),
    1,
  );
}

export function draftFromMeasurement(m: BodyMeasurement, units: Units): MeasurementDraft {
  const draft = { ...EMPTY_MEASUREMENT, notes: m.notes ?? '' };
  for (const f of MEASUREMENT_FIELDS) draft[f.key] = toDisplay(m[f.key], f.kind, units);
  return draft;
}

/** Storage-unit bounds converted to the display unit, for messages in the user's unit. */
function ruleFor(kind: 'weight' | 'length', units: Units): NumberRule {
  const base = kind === 'weight' ? RULES.bodyWeightKg : RULES.measurementCm;
  const conv = (v: number) =>
    kind === 'weight' ? kgToUnit(v, units.weight) : cmToUnit(v, units.length);
  return { min: Math.ceil(conv(base.min)), max: Math.floor(conv(base.max)) };
}

export type MeasurementResult =
  { ok: true; patch: MeasurementPatch } | { ok: false; errors: MeasurementErrors };

/**
 * Validates every field and builds a full patch (all fields present), so saving a date
 * replaces that day's entry exactly as shown in the form.
 */
export function resolveMeasurement(draft: MeasurementDraft, units: Units): MeasurementResult {
  const errors: MeasurementErrors = {};
  const patch: MeasurementPatch = {};
  let filled = 0;

  for (const f of MEASUREMENT_FIELDS) {
    const raw = draft[f.key];
    if (raw.trim() === '') {
      patch[f.key] = null;
      continue;
    }
    const r = parseNumberInput(raw, ruleFor(f.kind, units));
    if (!r.ok) {
      errors[f.key] = r.error;
      continue;
    }
    filled++;
    const stored =
      f.kind === 'weight' ? unitToKg(r.value, units.weight) : unitToCm(r.value, units.length);
    patch[f.key] = Math.round(stored * 100) / 100;
  }
  patch.notes = draft.notes.trim() || null;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  if (filled === 0) return { ok: false, errors: { form: 'Introduce al menos una medida.' } };
  return { ok: true, patch };
}
