import { describe, expect, it } from 'vitest';
import {
  addDays,
  dateRange,
  daysBetween,
  fallsOn,
  isDate,
  londonDate,
  monthsBefore,
} from '../src/lib/dates.ts';

describe('londonDate', () => {
  it.each([
    ['2026-01-15T23:59:59Z', '2026-01-15', 'winter, just before midnight'],
    ['2026-01-16T00:00:00Z', '2026-01-16', 'winter, midnight'],
    ['2026-06-15T22:59:59Z', '2026-06-15', 'summer, just before midnight in London'],
    ['2026-06-15T23:00:00Z', '2026-06-16', 'summer, midnight in London is 23:00 UTC'],
    ['2026-03-28T23:30:00Z', '2026-03-28', 'the night the clocks go forward'],
    ['2026-03-29T22:59:59Z', '2026-03-29', 'the 23-hour day'],
    ['2026-03-29T23:00:00Z', '2026-03-30', 'the end of the 23-hour day'],
    ['2026-10-24T23:00:00Z', '2026-10-25', 'the start of the 25-hour day'],
    ['2026-10-25T23:59:59Z', '2026-10-25', 'the end of the 25-hour day'],
    ['2026-10-26T00:00:00Z', '2026-10-26', 'the day after the clocks go back'],
  ])('%s is %s (%s)', (moment, expected) => {
    expect(londonDate(new Date(moment))).toBe(expected);
  });
});

describe('date arithmetic', () => {
  it('crosses clock changes, months and leap years', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-26', -2)).toBe('2026-10-24');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(dateRange('2026-02-27', '2026-03-01')).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
    ]);
    expect(dateRange('2026-03-02', '2026-03-01')).toEqual([]);
  });

  it('goes back whole months, stopping at the end of a short one', () => {
    expect(monthsBefore('2026-05-15', 1)).toBe('2026-04-15');
    expect(monthsBefore('2026-03-31', 1)).toBe('2026-02-28');
    expect(monthsBefore('2026-01-31', 1)).toBe('2025-12-31');
    expect(monthsBefore('2028-02-29', 12)).toBe('2027-02-28');
  });

  it('recognises real dates only', () => {
    expect(isDate('2026-02-28')).toBe(true);
    for (const bad of ['2026-02-29', '2026-13-01', '26-01-01', '2026-1-1', '', null, 5]) {
      expect(isDate(bad)).toBe(false);
    }
  });

  it('keeps yearly dates, moving 29 February in ordinary years', () => {
    expect(fallsOn('06-15', '2026-06-15')).toBe(true);
    expect(fallsOn('06-15', '2026-06-16')).toBe(false);
    expect(fallsOn('02-29', '2028-02-29')).toBe(true);
    expect(fallsOn('02-29', '2028-02-28')).toBe(false);
    expect(fallsOn('02-29', '2027-02-28')).toBe(true);
  });
});
