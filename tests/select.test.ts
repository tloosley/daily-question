import { describe, expect, it } from 'vitest';
import { QUESTIONS } from '../src/generated/questions.ts';
import { addDays, daysBetween } from '../src/lib/dates.ts';
import { seededRandom } from '../src/lib/random.ts';
import {
  chooseQuestion,
  CUSTOM,
  occasionOn,
  selectBankQuestion,
  selectCustomQuestion,
  type PastDay,
} from '../src/lib/select.ts';
import type { BankQuestion, Couple, CustomQuestion } from '../src/lib/types.ts';

const couple: Couple = {
  members: ['uidA', 'uidB'],
  names: { uidA: 'Alex', uidB: 'Sam' },
  startDate: '2026-01-05',
  anniversary: '09-12',
  birthdays: { uidA: '04-03', uidB: '11-20' },
};

const custom = (id: string, createdAt: number, authorUid = 'uidA'): CustomQuestion => ({
  id,
  authorUid,
  text: `Question ${id}`,
  type: 'text',
  createdAt,
});

/** Lives through `days` days, opening the app on each day for which `opens` returns true. */
function simulate(
  start: string,
  days: number,
  options: { opens?: () => boolean; customs?: CustomQuestion[] } = {},
): PastDay[] {
  const history: PastDay[] = [];
  for (let i = 0; i < days; i++) {
    if (options.opens && !options.opens()) continue;
    const date = addDays(start, i);
    const choice = chooseQuestion({
      date,
      couple: { ...couple, startDate: start },
      history,
      customs: options.customs ?? [],
      bank: QUESTIONS,
    });
    history.push({ date, ...choice });
  }
  return history;
}

function expectLimits(history: PastDay[], start: string) {
  const byDate = new Map(history.map((d) => [d.date, d]));
  const uses = new Map<string, number>();
  const everyday = QUESTIONS.filter((q) => !q.occasion).map((q) => q.id);

  for (const day of history) {
    const yesterday = byDate.get(addDays(day.date, -1));
    if (day.category !== 'SPEC') expect(day.category).not.toBe(yesterday?.category);
    if (day.depth === 3) {
      expect(yesterday?.depth).not.toBe(3);
      const week = [0, 1, 2, 3, 4, 5, 6].map((back) => byDate.get(addDays(day.date, -back)));
      expect(week.filter((d) => d?.depth === 3).length).toBeLessThanOrEqual(2);
    }
    if (daysBetween(start, day.date) < 14 && day.depth !== null) expect(day.depth).toBe(1);

    if (day.category !== 'SPEC' && day.category !== CUSTOM) {
      const fewest = Math.min(...everyday.map((id) => uses.get(id) ?? 0));
      expect(uses.get(day.questionId) ?? 0).toBe(fewest);
      uses.set(day.questionId, (uses.get(day.questionId) ?? 0) + 1);
    }
  }
}

describe('choosing from the bank', () => {
  // Each start date gives a different shuffle, so this covers the difficult end of the bank often.
  const starts = Array.from({ length: 12 }, (_, i) => addDays('2026-01-05', i * 37));

  it.each(starts)('keeps every limit for over two years from %s', (start) => {
    expectLimits(simulate(start, 800), start);
  });

  it.each(starts.slice(0, 6))('keeps every limit when days are missed, from %s', (start) => {
    const random = seededRandom(start);
    expectLimits(simulate(start, 900, { opens: () => random() < 0.75 }), start);
  });

  it('stays mostly playful', () => {
    const history = simulate('2026-01-05', 360);
    const light = history.filter((d) => d.depth === 1).length;
    expect(light / history.length).toBeGreaterThan(0.6);
    for (let i = 14; i + 28 <= 300; i += 28) {
      const month = history.slice(i, i + 28);
      expect(month.filter((d) => d.depth === 3).length).toBeLessThanOrEqual(8);
      expect(month.filter((d) => d.depth === 1).length).toBeGreaterThanOrEqual(10);
    }
  });

  it('is repeatable, and varies by date', () => {
    const pick = (date: string) => selectBankQuestion(date, [], QUESTIONS, '2026-01-01').id;
    expect(pick('2026-03-01')).toBe(pick('2026-03-01'));
    const month = Array.from({ length: 30 }, (_, i) => pick(addDays('2026-03-01', i)));
    expect(new Set(month).size).toBeGreaterThan(20);
  });

  it('does not depend on the order of the history', () => {
    const history = simulate('2026-01-05', 100);
    const next = addDays('2026-01-05', 100);
    expect(selectBankQuestion(next, [...history].reverse(), QUESTIONS, '2026-01-05')).toEqual(
      selectBankQuestion(next, history, QUESTIONS, '2026-01-05'),
    );
  });

  it('spaces out a run of deep questions added later instead of asking them back to back', () => {
    const start = '2026-01-05';
    const history = simulate(start, 380);
    const extra: BankQuestion[] = Array.from({ length: 6 }, (_, i) => ({
      ...QUESTIONS.find((q) => q.id === 'FUN-30')!,
      id: `FUN-${31 + i}`,
    }));
    const deep: string[] = [];
    for (let i = 380; i < 420; i++) {
      const date = addDays(start, i);
      const q = selectBankQuestion(date, history, [...QUESTIONS, ...extra], start);
      history.push({ date, questionId: q.id, category: q.category, depth: q.depth });
      if (q.depth === 3) deep.push(date);
    }
    for (const date of deep) {
      expect(deep).not.toContain(addDays(date, 1));
      expect(deep.filter((d) => d <= date && d > addDays(date, -7)).length).toBeLessThanOrEqual(2);
    }
    for (const q of extra) expect(history.some((d) => d.questionId === q.id)).toBe(true);
  });
});

describe('special dates', () => {
  it.each([
    ['2026-09-12', 'anniversary', 'SPEC-01'],
    ['2026-04-03', 'birthdayA', 'SPEC-02'],
    ['2026-11-20', 'birthdayB', 'SPEC-03'],
    ['2027-02-14', 'valentines', 'SPEC-04'],
    ['2027-01-01', 'newYear', 'SPEC-05'],
  ])('%s is %s', (date, occasion, questionId) => {
    expect(occasionOn(date, couple)).toBe(occasion);
    const choice = chooseQuestion({
      date,
      couple,
      history: [],
      customs: [custom('one', 1)],
      bank: QUESTIONS,
    });
    expect(choice).toMatchObject({ questionId, category: 'SPEC', depth: null });
  });

  it('prefers the anniversary when dates collide, and is quiet on ordinary days', () => {
    expect(occasionOn('2026-02-14', { ...couple, anniversary: '02-14' })).toBe('anniversary');
    expect(occasionOn('2026-05-05', couple)).toBeNull();
  });
});

describe('home-made questions', () => {
  it('come before the bank, oldest first, and carry their options', () => {
    const pick: CustomQuestion = { ...custom('old', 1), type: 'pick', options: ['Tea', 'Coffee'] };
    const choice = chooseQuestion({
      date: '2026-01-06',
      couple,
      history: [],
      customs: [custom('new', 2), pick],
      bank: QUESTIONS,
    });
    expect(choice).toEqual({
      questionId: 'CUS-old',
      text: 'Question old',
      type: 'pick',
      options: ['Tea', 'Coffee'],
      category: CUSTOM,
      depth: null,
    });
  });

  it('are used once each, never more than two in seven days, and never two days running', () => {
    const customs = Array.from({ length: 9 }, (_, i) => custom(`q${i}`, i));
    const history = simulate('2026-01-05', 60, { customs });
    const used = history.filter((d) => d.category === CUSTOM);
    expect(used.map((d) => d.questionId)).toEqual(customs.map((q) => `CUS-${q.id}`));
    for (const day of used) {
      const week = used.filter((d) => d.date <= day.date && d.date > addDays(day.date, -7));
      expect(week.length).toBeLessThanOrEqual(2);
    }
    expectLimits(history, '2026-01-05');
  });

  it('skips questions already marked as used', () => {
    const used = { ...custom('one', 1), usedOn: '2026-01-05' };
    expect(selectCustomQuestion('2026-02-01', [], [used])).toBeNull();
  });
});
