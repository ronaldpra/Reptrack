import type { LengthUnit, WeightUnit } from '@/types/domain';

/**
 * Storage policy: SQLite always stores kilograms and centimetres.
 * Conversion happens only at the UI boundary (input parsing and display).
 */

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB;
}

export function unitToKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value * KG_PER_LB;
}

export function cmToUnit(cm: number, unit: LengthUnit): number {
  return unit === 'cm' ? cm : cm / CM_PER_IN;
}

export function unitToCm(value: number, unit: LengthUnit): number {
  return unit === 'cm' ? value : value * CM_PER_IN;
}

export function roundTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

/** Trims trailing zeros: 50 → "50", 52.5 → "52.5", 52.25 → "52.25". */
export function formatNumber(value: number, maxDecimals = 2): string {
  return Number(value.toFixed(maxDecimals)).toString();
}

export function formatWeight(kg: number, unit: WeightUnit, maxDecimals = 1): string {
  return `${formatNumber(kgToUnit(kg, unit), maxDecimals)} ${unit}`;
}

export function formatLength(cm: number, unit: LengthUnit, maxDecimals = 1): string {
  return `${formatNumber(cmToUnit(cm, unit), maxDecimals)} ${unit}`;
}
