import { CATEGORIES } from '../generated/questions.ts';
import { CUSTOM } from './select.ts';
import type { QuestionSnapshot } from './types.ts';

const EMOJI: Record<string, string> = {
  FAV: '⭐',
  KID: '🪁',
  PPL: '🥳',
  US: '📸',
  LOVE: '💘',
  TALK: '💬',
  VAL: '🧭',
  AIM: '🚀',
  FUT: '🏡',
  TRIP: '🧳',
  DAY: '🍞',
  FUN: '🦆',
  SPEC: '🎂',
  [CUSTOM]: '✍️',
};

export const ALL_CATEGORIES = [...CATEGORIES, { code: CUSTOM, name: 'Home-made' }];

export function categoryName(code: string): string {
  return ALL_CATEGORIES.find((c) => c.code === code)?.name ?? code;
}

export function categoryEmoji(code: string): string {
  return EMOJI[code] ?? '❓';
}

/** Puts a name in place of `{partner}`. */
export function fillPartner(text: string, partnerName: string): string {
  return text.replaceAll('{partner}', partnerName);
}

/** The question on its own, away from its buttons. "Which wins?" needs its two options to make sense. */
export function questionInFull(
  question: Pick<QuestionSnapshot, 'text' | 'options'>,
  partnerName: string,
): string {
  const text = fillPartner(question.text, partnerName);
  return question.options ? `${text} ${question.options.join(' or ')}?` : text;
}
