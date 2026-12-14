/**
 * Numeric input parsing for user-typed fields.
 * Accepts comma or dot as decimal separator (Spanish keyboards emit commas).
 */

export type NumberRule = {
  min?: number;
  max?: number;
  integer?: boolean;
};

export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

export function parseNumberInput(raw: string, rule: NumberRule = {}): ParseResult {
  const text = raw.trim().replace(',', '.');
  if (text === '') return { ok: false, error: 'Campo obligatorio' };
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(text)) return { ok: false, error: 'Número no válido' };

  const value = Number(text);
  if (!Number.isFinite(value)) return { ok: false, error: 'Número no válido' };
  if (rule.integer && !Number.isInteger(value))
    return { ok: false, error: 'Debe ser un número entero' };
  if (rule.min !== undefined && value < rule.min) return { ok: false, error: `Mínimo ${rule.min}` };
  if (rule.max !== undefined && value > rule.max) return { ok: false, error: `Máximo ${rule.max}` };

  return { ok: true, value };
}

/** Common bounds, expressed in storage units (kg / cm). */
export const RULES = {
  weightKg: { min: 0, max: 1000 },
  bodyWeightKg: { min: 20, max: 400 },
  heightCm: { min: 100, max: 250 },
  measurementCm: { min: 5, max: 300 },
  reps: { min: 0, max: 200, integer: true },
  rir: { min: 0, max: 10, integer: true },
  sets: { min: 1, max: 20, integer: true },
  restSeconds: { min: 0, max: 1800, integer: true },
  age: { min: 10, max: 100, integer: true },
} as const satisfies Record<string, NumberRule>;
