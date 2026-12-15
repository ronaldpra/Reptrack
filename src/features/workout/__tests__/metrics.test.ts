import { activeSeconds, estimateOneRepMax, totalVolume } from '../metrics';
import { bestsFromSets, detectRecords, type RecordCandidateSet } from '../records';

const set = (
  id: string,
  weightKg: number,
  reps: number,
  setType: RecordCandidateSet['setType'] = 'working',
  exerciseId = 'bench',
): RecordCandidateSet => ({ id, exerciseId, weightKg, reps, setType });

describe('metrics', () => {
  it('excludes warm-ups from volume', () => {
    expect(
      totalVolume([
        { weightKg: 20, reps: 10, setType: 'warmup' },
        { weightKg: 60, reps: 8, setType: 'working' },
        { weightKg: 60, reps: 6, setType: 'failure' },
      ]),
    ).toBe(840);
  });

  it('estimates 1RM with Epley and refuses high-rep sets', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.67, 2);
    expect(estimateOneRepMax(60, 15)).toBeNull();
    expect(estimateOneRepMax(0, 10)).toBeNull();
  });

  it('subtracts stored and ongoing pauses from elapsed time', () => {
    const start = Date.parse('2026-12-15T10:00:00Z');
    const w = { startedAt: '2026-12-15T10:00:00Z', pausedAt: null, pausedSeconds: 120 };
    expect(activeSeconds(w, start + 600_000)).toBe(480);
    expect(activeSeconds({ ...w, pausedAt: '2026-12-15T10:08:00Z' }, start + 600_000)).toBe(360);
    expect(activeSeconds({ ...w, endedAt: '2026-12-15T10:05:00Z' }, start + 999_999)).toBe(180);
  });
});

describe('records', () => {
  it('gives no records on the first session of an exercise', () => {
    expect(detectRecords([set('a', 100, 5)], new Map())).toEqual([]);
  });

  it('detects weight, volume and e1RM improvements once per type', () => {
    const prev = bestsFromSets([set('old1', 100, 5), set('old2', 90, 8)]);
    const records = detectRecords(
      [set('s1', 102.5, 5), set('s2', 102.5, 4), set('w', 140, 1, 'warmup')],
      prev,
    );
    expect(records.map((r) => [r.recordType, r.workoutSetId])).toEqual([
      ['max_weight', 's1'],
      ['max_e1rm', 's1'],
    ]);
    // volume: 102.5×5 = 512.5 < 90×8 = 720 → no volume record
  });

  it('only counts unloaded sets for rep records', () => {
    const prev = bestsFromSets([set('o', 0, 10, 'working', 'pullup')]);
    const records = detectRecords(
      [set('a', 0, 12, 'working', 'pullup'), set('b', 10, 15, 'working', 'pullup')],
      prev,
    );
    expect(records.find((r) => r.recordType === 'max_reps')).toMatchObject({
      workoutSetId: 'a',
      value: 12,
      previous: 10,
    });
  });

  it('ignores ties', () => {
    const prev = bestsFromSets([set('o', 100, 5)]);
    expect(detectRecords([set('s', 100, 5)], prev)).toEqual([]);
  });
});
