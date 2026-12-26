import { describe, expect, it } from 'vitest';
import { addDays } from '../src/lib/dates.ts';
import { guessRecord, matches, revealedDays, streak } from '../src/lib/stats.ts';
import type { Answer, Day, DayState, Reaction, Status } from '../src/lib/types.ts';
import { A, B, couple, START } from './fake-backend.ts';

const on = (n: number) => addDays(START, n);

/** What Alex did on a day, then what Sam did. */
type Did = [DayState | null, DayState | null];

/** Turns one entry per day, from the start, into statuses. */
function history(days: Did[]): Status[] {
  return days.flatMap(([a, b], n) => [
    ...(a ? [{ date: on(n), uid: A, state: a }] : []),
    ...(b ? [{ date: on(n), uid: B, state: b }] : []),
  ]);
}
const both: Did = ['answered', 'answered'];
const missed: Did = ['answered', null];
const skipped: Did = ['answered', 'skipped'];

describe('streak', () => {
  it.each<[string, Did[], number, number]>([
    ['nothing yet', [], 0, 0],
    ['three in a row including today', [both, both, both], 2, 3],
    ['today still to do', [both, both], 2, 2],
    ['today half done', [both, both, missed], 2, 2],
    ['a missed day', [both, missed, both, both], 3, 2],
    ['a skipped day is passed over, not counted', [both, skipped, both], 2, 2],
    ['a day that both skipped', [both, ['skipped', 'skipped'], both], 2, 2],
    ['yesterday missed', [both, both, missed], 3, 0],
  ])('%s', (_, days, today, expected) => {
    expect(streak(history(days), couple, on(today))).toBe(expected);
  });
});

describe('matches and guesses', () => {
  const day = (n: number, type: Day['type']): Day => ({
    date: on(n),
    questionId: `Q-${n}`,
    text: 'Question?',
    type,
    options: type === 'pick' ? ['Dogs', 'Cats'] : null,
    category: 'FAV',
    depth: 1,
  });
  const answer = (
    n: number,
    uid: string,
    value: string | number,
    guess?: string | number,
  ): Answer => ({
    date: on(n),
    uid,
    answer: value,
    ...(guess === undefined ? {} : { guess }),
    createdAt: 0,
    updatedAt: 0,
  });
  const reactions: Reaction[] = [
    { date: on(3), uid: B, judgement: 'close' },
    { date: on(3), uid: A, judgement: 'not-quite' },
  ];
  const archive = {
    days: [
      day(0, 'pick'),
      day(1, 'scale'),
      day(2, 'who'),
      day(3, 'text'),
      day(4, 'text'),
      day(5, 'pick'),
    ],
    statuses: [],
    answers: [
      ...[answer(0, A, 'Dogs', 'Dogs'), answer(0, B, 'Dogs', 'Cats')], // match; right, wrong
      ...[answer(1, A, 7, 2), answer(1, B, 8, 7)], // match, within one; wrong, right
      ...[answer(2, A, A), answer(2, B, 'both')], // no match; nobody guessed
      ...[answer(3, A, 'Tea', 'Jam'), answer(3, B, 'Marmalade', 'Gin')], // judged close; not quite
      ...[answer(4, A, 'Tea', 'Jam'), answer(4, B, 'Tea')], // not judged yet
      answer(5, A, 'Cats', 'Cats'), // not revealed
    ],
    reactions,
  };
  const revealed = revealedDays(archive, couple);

  it('counts only days that both have answered', () => {
    expect(revealed.map((r) => r.day.date)).toEqual([on(0), on(1), on(2), on(3), on(4)]);
  });

  it('counts matches out of the questions that can match', () => {
    expect(matches(revealed, couple)).toEqual({ matched: 2, outOf: 3 });
  });

  it('scores each person’s guesses, with half marks for close', () => {
    expect(guessRecord(revealed, A, B)).toEqual({
      'spot-on': 1,
      close: 1,
      'not-quite': 1,
      accuracy: 50,
    });
    expect(guessRecord(revealed, B, A)).toEqual({
      'spot-on': 1,
      close: 0,
      'not-quite': 2,
      accuracy: 33,
    });
    expect(guessRecord([], A, B).accuracy).toBeNull();
  });
});
