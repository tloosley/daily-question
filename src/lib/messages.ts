import { seededPick } from './random.ts';

type Lines = readonly [string, ...string[]];

const WAITING: Lines = [
  'Sealed. {partner} is presumably thinking very hard.',
  'Over to {partner}. No pressure. Some pressure.',
  'Yours is in. Now we wait, with dignity.',
  '{partner} cannot see this yet. Feel free to look smug.',
  'Done. You may now stare at your phone meaningfully.',
  'Locked away until {partner} answers. No peeking on either side.',
  'First to answer. There is no prize, but still.',
];

const TEASE: Lines = [
  'It is just sitting there. Waiting. For you.',
  'And no, you cannot have a hint.',
  'You know what you have to do.',
  'It could be about you. It probably is.',
  'Answer to turn the card over.',
];

const MATCH: Lines = [
  'Snap! Same answer.',
  'Two people, one brain cell.',
  'Suspiciously in sync.',
  'A perfect match. How sickening.',
  'Great minds. And also you two.',
];

const NEAR: Lines = ['Close enough to count.', 'One apart. We are calling it a match.'];

const CLASH: Lines = [
  'You disagree. One of you is wrong.',
  'Opposites attract, apparently.',
  'Not a match. Discuss.',
  'Agree to disagree. Or do not.',
  'Well, this will be a fun conversation.',
];

export const waitingMessage = (date: string) => seededPick(WAITING, `wait ${date}`);
export const teaseMessage = (date: string) => seededPick(TEASE, `tease ${date}`);

export function matchMessage(date: string, match: boolean, exact: boolean): string {
  return seededPick(match ? (exact ? MATCH : NEAR) : CLASH, `match ${date}`);
}
