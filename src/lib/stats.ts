import { answerId, guessResult, isMatch } from './answers.ts';
import { addDays } from './dates.ts';
import type { Answer, Couple, Day, Judgement, Reaction, Status } from './types.ts';

/** Everything that this person is allowed to see, on every day so far. */
export interface Archive {
  /** Oldest first. */
  days: Day[];
  statuses: Status[];
  /** Both people's answers, for days that have been revealed. */
  answers: Answer[];
  reactions: Reaction[];
}

export interface RevealedDay {
  day: Day;
  answers: Record<string, Answer>;
  reactions: Record<string, Reaction | undefined>;
}

/** The days that both have answered, oldest first. */
export function revealedDays({ days, answers, reactions }: Archive, couple: Couple): RevealedDay[] {
  const answerById = new Map(answers.map((a) => [answerId(a.date, a.uid), a]));
  const reactionById = new Map(reactions.map((r) => [answerId(r.date, r.uid), r]));
  const [a, b] = couple.members;
  return days.flatMap((day) => {
    const [ofA, ofB] = [
      answerById.get(answerId(day.date, a)),
      answerById.get(answerId(day.date, b)),
    ];
    if (!ofA || !ofB) return [];
    return {
      day,
      answers: { [a]: ofA, [b]: ofB },
      reactions: {
        [a]: reactionById.get(answerId(day.date, a)),
        [b]: reactionById.get(answerId(day.date, b)),
      },
    };
  });
}

/**
 * Days in a row that both have answered. Today does not break it, because there is still time. Nor
 * does a skip, because skipping has no penalty: that day is passed over. Answering late repairs it.
 */
export function streak(statuses: readonly Status[], couple: Couple, today: string): number {
  const states = new Map(statuses.map((s) => [answerId(s.date, s.uid), s.state]));
  let length = 0;
  for (let date = today; date >= couple.startDate; date = addDays(date, -1)) {
    const both = couple.members.map((uid) => states.get(answerId(date, uid)));
    if (both.every((state) => state === 'answered')) length += 1;
    else if (!both.includes('skipped') && date !== today) break;
  }
  return length;
}

export function matches(revealed: readonly RevealedDay[], couple: Couple) {
  const [a, b] = couple.members;
  const results = revealed
    .map(({ day, answers }) => isMatch(day.type, answers[a]!.answer, answers[b]!.answer))
    .filter((match) => match !== null);
  return { matched: results.filter(Boolean).length, outOf: results.length };
}

export interface GuessRecord extends Record<Judgement, number> {
  /** 0 to 100, with half marks for "close". Null before the first guess has been scored. */
  accuracy: number | null;
}

export function guessRecord(
  revealed: readonly RevealedDay[],
  guesser: string,
  answerer: string,
): GuessRecord {
  const record = { 'spot-on': 0, close: 0, 'not-quite': 0 };
  for (const { day, answers, reactions } of revealed) {
    const result = guessResult(
      day.type,
      answers[guesser]!,
      answers[answerer]!,
      reactions[answerer],
    );
    if (result) record[result] += 1;
  }
  const scored = record['spot-on'] + record.close + record['not-quite'];
  const marks = record['spot-on'] + record.close / 2;
  return { ...record, accuracy: scored ? Math.round((marks / scored) * 100) : null };
}
