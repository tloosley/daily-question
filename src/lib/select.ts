import { addDays, fallsOn } from './dates.ts';
import { seededShuffle } from './random.ts';
import type { BankQuestion, Couple, CustomQuestion, Occasion, QuestionSnapshot } from './types.ts';

export const LIGHT_ONLY_DAYS = 14;
export const MAX_DEEP_IN_SEVEN_DAYS = 2;
export const MAX_CUSTOM_IN_SEVEN_DAYS = 2;

/** Category code, and ID prefix, for questions the two of you write yourselves. */
export const CUSTOM = 'CUS';

/** What selection needs to know about a day that already has a question. */
export interface PastDay {
  date: string;
  questionId: string;
  category: string;
  depth: number | null;
}

export interface Choice extends QuestionSnapshot {
  questionId: string;
}

export const customQuestionId = (id: string) => `${CUSTOM}-${id}`;

/** Decides the question for a date: special date, then home-made question, then the bank. */
export function chooseQuestion(input: {
  date: string;
  couple: Couple;
  history: readonly PastDay[];
  customs: readonly CustomQuestion[];
  bank: readonly BankQuestion[];
}): Choice {
  const { date, couple, history, customs, bank } = input;

  const occasion = occasionOn(date, couple);
  const special = occasion && bank.find((q) => q.occasion === occasion);
  if (special) return snapshot(special.id, special);

  const custom = selectCustomQuestion(date, history, customs);
  if (custom) {
    return {
      questionId: customQuestionId(custom.id),
      text: custom.text,
      type: custom.type,
      options: custom.options ?? null,
      category: CUSTOM,
      depth: null,
    };
  }

  const chosen = selectBankQuestion(date, history, bank, couple.startDate);
  return snapshot(chosen.id, chosen);
}

function snapshot(questionId: string, q: QuestionSnapshot): Choice {
  const { text, type, options, category, depth } = q;
  return { questionId, text, type, options, category, depth };
}

/** If two occasions share a date, the more personal one wins. */
export function occasionOn(date: string, couple: Couple): Occasion | null {
  const [a, b] = couple.members;
  if (fallsOn(couple.anniversary, date)) return 'anniversary';
  if (fallsOn(couple.birthdays[a] ?? '', date)) return 'birthdayA';
  if (fallsOn(couple.birthdays[b] ?? '', date)) return 'birthdayB';
  if (fallsOn('02-14', date)) return 'valentines';
  if (fallsOn('01-01', date)) return 'newYear';
  return null;
}

/** The oldest unused home-made question, unless the week has had its share or yesterday was one. */
export function selectCustomQuestion(
  date: string,
  history: readonly PastDay[],
  customs: readonly CustomQuestion[],
): CustomQuestion | null {
  const recent = lastDays(date, history, 6).filter((d) => d.category === CUSTOM);
  if (recent.length >= MAX_CUSTOM_IN_SEVEN_DAYS) return null;
  if (recent.some((d) => d.date === addDays(date, -1))) return null;

  const used = new Set(history.map((d) => d.questionId));
  const unused = customs.filter((q) => !q.usedOn && !used.has(customQuestionId(q.id)));
  unused.sort((x, y) => x.createdAt - y.createdAt || (x.id < y.id ? -1 : 1));
  return unused[0] ?? null;
}

/**
 * Picks from the bank. The same date, history and bank always give the same question.
 *
 * Questions used least often come first, which means nothing repeats until everything has been
 * used. The awkward part is the end of the bank: picking carelessly could leave, say, three deep
 * questions for the last three days. So each pick is checked with `canFinish`, which confirms that
 * everything left can still be asked within the limits.
 */
export function selectBankQuestion(
  date: string,
  history: readonly PastDay[],
  bank: readonly BankQuestion[],
  startDate: string,
): BankQuestion {
  const uses = new Map<string, number>();
  for (const day of history) {
    if (day.date < date) uses.set(day.questionId, (uses.get(day.questionId) ?? 0) + 1);
  }
  const everyday = bank.filter((q) => q.occasion === null);
  const usesOf = (q: BankQuestion) => uses.get(q.id) ?? 0;

  const week = lastDays(date, history, 6);
  const yesterday = week.find((d) => d.date === addDays(date, -1));
  const deepDays = new Set(week.filter((d) => d.depth === 3).map((d) => d.date));
  /** Whether each of the last six days was deep, most recent first. */
  const deep = [1, 2, 3, 4, 5, 6].map((back) => deepDays.has(addDays(date, -back)));
  const lightOnly = date < addDays(startDate, LIGHT_ONLY_DAYS);

  const allowed = (q: BankQuestion) =>
    q.category !== yesterday?.category &&
    (!lightOnly || q.depth === 1) &&
    (q.depth !== 3 || deepAllowed(deep));

  const tiers = [...new Set(everyday.map(usesOf))].sort((a, b) => a - b);
  for (const tier of tiers) {
    const pool = everyday.filter((q) => usesOf(q) === tier);
    const candidates = seededShuffle(pool.filter(allowed), date);
    const best = candidates.find((q) =>
      canFinish(
        pool.filter((other) => other !== q),
        q.category,
        [q.depth === 3, ...deep.slice(0, 5)],
      ),
    );
    const choice = best ?? candidates[0];
    if (choice) return choice;
    // Only reachable if the bank is edited part-way through, for example by adding a run of deep
    // questions. Reusing an older question in between is kinder than breaking the depth limits.
  }

  const fallback = everyday[0];
  if (!fallback) throw new Error('The question bank is empty');
  return fallback;
}

function lastDays(date: string, history: readonly PastDay[], days: number): PastDay[] {
  const from = addDays(date, -days);
  return history.filter((d) => d.date >= from && d.date < date);
}

function deepAllowed(lastSix: readonly boolean[]): boolean {
  return !lastSix[0] && lastSix.filter(Boolean).length < MAX_DEEP_IN_SEVEN_DAYS;
}

/**
 * Whether the remaining questions can be asked on consecutive days without breaking a limit.
 * Plays the rest of the bank out greedily: deep questions as early as allowed, and always from the
 * category with the most left.
 */
export function canFinish(
  remaining: readonly BankQuestion[],
  lastCategory: string,
  lastSix: readonly boolean[],
): boolean {
  const left = new Map<string, { deep: number; other: number }>();
  for (const q of remaining) {
    const counts = left.get(q.category) ?? { deep: 0, other: 0 };
    counts[q.depth === 3 ? 'deep' : 'other'] += 1;
    left.set(q.category, counts);
  }

  let last = lastCategory;
  let recent = [...lastSix];
  for (let total = remaining.length; total > 0; total--) {
    const deepToday = deepAllowed(recent);
    let pick: { category: string; deep: boolean; rank: number } | null = null;
    for (const [category, { deep, other }] of left) {
      if (category === last) continue;
      const isDeep = deepToday && deep > 0;
      if (!isDeep && other === 0) continue;
      const size = deep + other;
      // A category holding over half of what is left has to go now, or it will end up back to back.
      const rank = (size * 2 > total ? 2000 : 0) + (isDeep ? 1000 : 0) + size;
      if (!pick || rank > pick.rank) pick = { category, deep: isDeep, rank };
    }
    if (!pick) return false;
    left.get(pick.category)![pick.deep ? 'deep' : 'other'] -= 1;
    last = pick.category;
    recent = [pick.deep, ...recent.slice(0, 5)];
  }
  return true;
}
