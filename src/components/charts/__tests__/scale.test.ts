import { formatCompact, labelIndices, niceMax, paddedDomain } from '../scale';

describe('chart scales', () => {
  it('rounds axis maxima to nice values', () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(1800)).toBe(2000);
    expect(niceMax(2300)).toBe(2500);
    expect(niceMax(4100)).toBe(5000);
  });

  it('pads line domains and handles flat series', () => {
    expect(paddedDomain([80, 80])).toEqual([76, 84]);
    const [lo, hi] = paddedDomain([80, 90]);
    expect(lo).toBeCloseTo(78.5);
    expect(hi).toBeCloseTo(91.5);
  });

  it('formats compact Spanish numbers', () => {
    expect(formatCompact(12500)).toBe('13 k');
    expect(formatCompact(1250)).toBe('1,3 k');
    expect(formatCompact(950)).toBe('950');
    expect(formatCompact(52.5)).toBe('52,5');
  });

  it('spaces labels and always keeps the latest', () => {
    expect(labelIndices(12, 300)).toEqual([2, 5, 8, 11]);
    expect(labelIndices(3, 300)).toEqual([0, 1, 2]);
  });
});
