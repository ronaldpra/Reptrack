import { EMPTY_MEASUREMENT, draftFromMeasurement, resolveMeasurement } from '../measurementForm';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

const METRIC = { weight: 'kg', length: 'cm' } as const;
const IMPERIAL = { weight: 'lb', length: 'in' } as const;

describe('measurement form', () => {
  it('requires at least one value', () => {
    expect(resolveMeasurement(EMPTY_MEASUREMENT, METRIC)).toEqual({
      ok: false,
      errors: { form: 'Introduce al menos una medida.' },
    });
  });

  it('builds a full patch with nulls for empty fields', () => {
    const r = resolveMeasurement(
      { ...EMPTY_MEASUREMENT, bodyWeightKg: '80,4', waistCm: '82' },
      METRIC,
    );
    expect(r).toEqual({
      ok: true,
      patch: {
        bodyWeightKg: 80.4,
        armCm: null,
        chestCm: null,
        waistCm: 82,
        hipsCm: null,
        thighCm: null,
        calfCm: null,
        notes: null,
      },
    });
  });

  it('converts imperial units and validates bounds in them', () => {
    const r = resolveMeasurement(
      { ...EMPTY_MEASUREMENT, bodyWeightKg: '180', armCm: '15' },
      IMPERIAL,
    );
    expect(r.ok && r.patch.bodyWeightKg).toBeCloseTo(81.65, 2);
    expect(r.ok && r.patch.armCm).toBeCloseTo(38.1, 2);
    const bad = resolveMeasurement({ ...EMPTY_MEASUREMENT, waistCm: '1' }, METRIC);
    expect(bad).toMatchObject({ ok: false, errors: { waistCm: 'Mínimo 5' } });
  });

  it('round-trips a stored measurement into the form', () => {
    const draft = draftFromMeasurement(
      {
        id: 'm',
        localDate: '2026-12-20',
        bodyWeightKg: 81.6466,
        armCm: 38.1,
        chestCm: null,
        waistCm: null,
        hipsCm: null,
        thighCm: null,
        calfCm: null,
        notes: 'mañana',
        createdAt: '',
        updatedAt: '',
      },
      IMPERIAL,
    );
    expect(draft).toMatchObject({ bodyWeightKg: '180', armCm: '15', chestCm: '', notes: 'mañana' });
  });
});
