import { isDate } from './dates.ts';
import type { Couple } from './types.ts';

/** Longest username. Must match firestore.rules. */
export const MAX_NAME = 30;

/** Usernames ignore capitals, because phones like to add them. */
export const isSameName = (x: string, y: string) =>
  x.trim().toLowerCase() === y.trim().toLowerCase();

/** `config/couple` may have been corrected by hand, so say exactly what is wrong with it. */
export class SetupError extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Accepts MM-DD, or a full date with a year, and returns MM-DD. Null if there is no such day. */
export function monthDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const short = value.length === 10 ? value.slice(5) : value;
  return isDate(`2028-${short}`) ? short : null; // 2028 is a leap year, so 02-29 is allowed.
}

export function parseCouple(data: unknown): Couple {
  const problems: string[] = [];
  const source = isRecord(data) ? data : {};

  const members = Array.isArray(source.members) ? (source.members as unknown[]) : [];
  const [a, b] = members;
  if (members.length !== 2 || a !== 'a' || b !== 'b') {
    throw new SetupError('"members" should be an array holding "a", then "b"');
  }

  const names: Record<string, string> = {};
  const birthdays: Record<string, string> = {};
  for (const uid of [a, b]) {
    const name = isRecord(source.names) ? source.names[uid] : null;
    if (typeof name === 'string' && name.trim()) names[uid] = name.trim();
    else problems.push(`"names" needs a string for "${uid}"`);

    const birthday = monthDay(isRecord(source.birthdays) ? source.birthdays[uid] : null);
    if (birthday) birthdays[uid] = birthday;
    else problems.push(`"birthdays" needs a string like 05-31 for "${uid}"`);
  }

  if (!isDate(source.startDate)) problems.push('"startDate" should be a string like 2026-05-31');
  const anniversary = monthDay(source.anniversary);
  if (!anniversary) problems.push('"anniversary" should be a string like 05-31');

  if (problems.length > 0) throw new SetupError(problems.join('. '));
  return {
    members: [a, b],
    names,
    birthdays,
    startDate: source.startDate as string,
    anniversary: anniversary!,
  };
}
