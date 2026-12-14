import {
  daysBetween,
  formatDuration,
  formatDurationLong,
  fromLocalDateKey,
  startOfWeek,
  toLocalDateKey,
} from '../dates';
import { formatNumber, formatWeight, kgToUnit, roundTo, unitToCm, unitToKg } from '../units';
import { parseNumberInput, RULES } from '../validation';

describe('units', () => {
  it('round-trips kg ↔ lb', () => {
    expect(unitToKg(kgToUnit(100, 'lb'), 'lb')).toBeCloseTo(100, 10);
    expect(kgToUnit(100, 'lb')).toBeCloseTo(220.462, 3);
  });

  it('converts inches to cm', () => {
    expect(unitToCm(10, 'in')).toBeCloseTo(25.4, 10);
  });

  it('rounds to plate step', () => {
    expect(roundTo(51.3, 2.5)).toBe(52.5);
    expect(roundTo(51.2, 2.5)).toBe(50);
  });

  it('formats without trailing zeros', () => {
    expect(formatNumber(50)).toBe('50');
    expect(formatNumber(52.5)).toBe('52.5');
    expect(formatWeight(50, 'kg')).toBe('50 kg');
  });
});

describe('parseNumberInput', () => {
  it('accepts comma decimal separator', () => {
    expect(parseNumberInput('52,5', RULES.weightKg)).toEqual({ ok: true, value: 52.5 });
  });

  it('rejects empty and garbage', () => {
    expect(parseNumberInput('  ').ok).toBe(false);
    expect(parseNumberInput('12a').ok).toBe(false);
    expect(parseNumberInput('1.2.3').ok).toBe(false);
  });

  it('enforces integer and bounds', () => {
    expect(parseNumberInput('8.5', RULES.reps).ok).toBe(false);
    expect(parseNumberInput('-1', RULES.reps).ok).toBe(false);
    expect(parseNumberInput('11', RULES.rir).ok).toBe(false);
    expect(parseNumberInput('8', RULES.reps)).toEqual({ ok: true, value: 8 });
  });
});

describe('dates', () => {
  it('round-trips local date keys', () => {
    expect(toLocalDateKey(fromLocalDateKey('2026-03-29'))).toBe('2026-03-29');
  });

  it('counts calendar days across DST and months', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-01-10', '2026-01-03')).toBe(-7);
  });

  it('weeks start on Monday', () => {
    // 2026-12-13 is a Sunday → week starts Monday 2026-12-07.
    expect(toLocalDateKey(startOfWeek(fromLocalDateKey('2026-12-13')))).toBe('2026-12-07');
    expect(toLocalDateKey(startOfWeek(fromLocalDateKey('2026-12-14')))).toBe('2026-12-14');
  });

  it('formats durations', () => {
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDurationLong(5400)).toBe('1 h 30 min');
    expect(formatDurationLong(900)).toBe('15 min');
  });
});
