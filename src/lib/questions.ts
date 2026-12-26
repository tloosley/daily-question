import { CATEGORIES } from '../generated/questions.ts';
import { CUSTOM } from './select.ts';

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
