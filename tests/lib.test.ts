import { describe, expect, it } from 'vitest';
import { displayAnswer, guessResult, isMatch } from '../src/lib/answers.ts';
import { parseCouple } from '../src/lib/couple.ts';
import type { Answer } from '../src/lib/types.ts';
import { A, B, couple } from './fake-backend.ts';

describe('matching', () => {
  it('compares each kind of answer', () => {
    expect(isMatch('who', A, A)).toBe(true);
    expect(isMatch('who', A, 'both')).toBe(false);
    expect(isMatch('pick', 'Dogs', 'Cats')).toBe(false);
    expect(isMatch('scale', 7, 8)).toBe(true);
    expect(isMatch('scale', 9, 10)).toBe(true);
    expect(isMatch('scale', 7, 9)).toBe(false);
    expect(isMatch('text', 'Same', 'Same')).toBeNull();
  });

  it('scores guesses against the partner’s answer', () => {
    const answer = (uid: string, value: string | number, guess?: string | number): Answer => ({
      date: '2026-01-05',
      uid,
      answer: value,
      ...(guess === undefined ? {} : { guess }),
      createdAt: 0,
      updatedAt: 0,
    });
    const judged = { date: '2026-01-05', uid: B, judgement: 'close' } as const;
    expect(guessResult('scale', answer(A, 1, 6), answer(B, 5), null)).toBe('spot-on');
    expect(guessResult('pick', answer(A, 'Dogs', 'Dogs'), answer(B, 'Cats'), null)).toBe(
      'not-quite',
    );
    expect(guessResult('pick', answer(A, 'Dogs'), answer(B, 'Dogs'), null)).toBeNull();
    expect(guessResult('text', answer(A, 'x', 'y'), answer(B, 'y'), null)).toBeNull();
    expect(guessResult('text', answer(A, 'x', 'y'), answer(B, 'y'), judged)).toBe('close');
  });

  it('shows names rather than "a" and "b"', () => {
    expect(displayAnswer('who', B, couple)).toBe('Sam');
    expect(displayAnswer('who', 'both', couple)).toBe('Both');
    expect(displayAnswer('scale', 7, couple)).toBe('7 out of 10');
  });
});

describe('reading config/couple', () => {
  const good = { ...couple, anniversary: '2020-09-12' };

  it('accepts a correct document, with or without a year in the anniversary', () => {
    expect(parseCouple(good)).toEqual(couple);
    expect(parseCouple({ ...good, anniversary: '02-29' }).anniversary).toBe('02-29');
  });

  it.each([
    ['nothing at all', undefined, 'members'],
    ['one member', { ...good, members: [A] }, 'members'],
    ['the members the wrong way round', { ...good, members: [B, A] }, 'members'],
    ['a missing name', { ...good, names: { [A]: 'Alex' } }, '"names" needs a string for "b"'],
    ['a date in the wrong order', { ...good, startDate: '05-01-2026' }, 'startDate'],
    ['a timestamp', { ...good, startDate: { seconds: 5 } }, 'startDate'],
    [
      'a birthday that does not exist',
      { ...good, birthdays: { [A]: '04-31', [B]: '11-20' } },
      'for "a"',
    ],
  ])('explains %s', (_, data, message) => {
    expect(() => parseCouple(data)).toThrow(message);
  });
});
