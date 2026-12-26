import type { Answer, AnswerValue, Couple, Judgement, QuestionType, Reaction } from './types.ts';

export const BOTH = 'both';
export const MAX_ANSWER = 2000;
export const MAX_COMMENT = 500;
export const MAX_QUESTION = 300;
export const MAX_OPTION = 60;

/** Must match the list in firestore.rules. */
export const REACTIONS = [
  { emoji: '❤️', name: 'Love it' },
  { emoji: '😂', name: 'Funny' },
  { emoji: '🥹', name: 'Touched' },
  { emoji: '😮', name: 'Surprised' },
  { emoji: '🔥', name: 'Fire' },
  { emoji: '🙈', name: 'Oh dear' },
] as const;

export const JUDGEMENTS: { value: Judgement; label: string }[] = [
  { value: 'spot-on', label: 'Spot on' },
  { value: 'close', label: 'Close' },
  { value: 'not-quite', label: 'Not quite' },
];

export const answerId = (date: string, uid: string) => `${date}_${uid}`;

/** Whether two answers count as the same. Null for text, which only a person can judge. */
export function isMatch(type: QuestionType, x: AnswerValue, y: AnswerValue): boolean | null {
  if (type === 'text') return null;
  if (type === 'scale') return Math.abs(Number(x) - Number(y)) <= 1;
  return x === y;
}

/**
 * How good a guess was. Null if there was no guess, or if it was in words and the person who gave
 * the answer has not judged it yet.
 */
export function guessResult(
  type: QuestionType,
  guesser: Answer,
  answerer: Answer,
  answererReaction: Reaction | null | undefined,
): Judgement | null {
  if (guesser.guess === undefined) return null;
  const match = isMatch(type, guesser.guess, answerer.answer);
  if (match === null) return answererReaction?.judgement ?? null;
  return match ? 'spot-on' : 'not-quite';
}

/** An answer as people should see it. "Who" answers are stored as "a" or "b", never as "me". */
export function displayAnswer(type: QuestionType, value: AnswerValue, couple: Couple): string {
  if (type === 'who') return value === BOTH ? 'Both' : (couple.names[value] ?? 'Someone');
  if (type === 'scale') return `${value} out of 10`;
  return String(value);
}
