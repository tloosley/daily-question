import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  setLogLevel,
  Timestamp,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { addDays, londonDate } from '../../src/lib/dates.ts';

// The rules work out today's date in London for themselves. The emulator cannot change the time, so
// this loads the same rules with the clock read from the document instead, and checks them against
// the app's own idea of the date around midnight and clock changes.

const MEMBER = 'uidOfPersonA';
const rules = readFileSync(process.env.RULES_FILE ?? 'firestore.rules', 'utf8');
const clocked = rules
  .replace('londonTime(request.time)', 'londonTime(request.resource.data.now)')
  .replace('&& validDay(request.resource.data)\n', '\n');

const asDb = (value: unknown) => value as Firestore;
let env: RulesTestEnvironment;
let db: Firestore;

beforeAll(async () => {
  setLogLevel('silent');
  if (clocked.length === rules.length) throw new Error('The clock was not replaced');
  env = await initializeTestEnvironment({
    projectId: `demo-daily-question-clock-${process.env.RULES_RUN ?? 'main'}`,
    firestore: { rules: clocked },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((context) =>
    setDoc(doc(asDb(context.firestore()), 'config', 'couple'), {
      members: [MEMBER, 'uidOfPersonB'],
    }),
  );
  db = asDb(env.authenticatedContext(MEMBER).firestore());
});

afterAll(() => env.cleanup());

/** Every night in the weeks when the clocks could change, and a few others, by time of night. */
const nights = (year: number) => {
  const dates = ['03', '10'].flatMap((month) =>
    [24, 25, 26, 27, 28, 29, 30, 31].map((day) => `${year}-${month}-${day}`),
  );
  return ['22:59:59', '23:00:00', '23:59:59'].map((time) =>
    [`${year}-01-01`, `${year}-06-30`, `${year}-12-30`, ...dates].map(
      (date) => new Date(`${date}T${time}Z`),
    ),
  );
};

const written = (now: Date, note: string) => ({
  questionId: 'FAV-01',
  now: Timestamp.fromDate(now),
  note,
});

describe('the London clock in the rules', () => {
  // 31 March falls on six different weekdays in these years, including a Sunday.
  it.each([2026, 2027, 2028, 2029, 2030, 2031])('agrees with the app in %i', async (year) => {
    for (const moments of nights(year)) {
      // The right date is accepted. When the clocks go back, two nights running at 23:00 UTC fall
      // on the same London date, so alternate nights go in separate batches.
      for (const alternate of [0, 1]) {
        const some = moments.filter((_, i) => i % 2 === alternate);
        const right = writeBatch(db);
        for (const now of some) right.set(doc(db, 'days', londonDate(now)), written(now, 'right'));
        await assertSucceeds(right.commit());
        await env.withSecurityRulesDisabled(async (context) => {
          const admin = asDb(context.firestore());
          const clear = writeBatch(admin);
          for (const now of some) clear.delete(doc(admin, 'days', londonDate(now)));
          await clear.commit();
        });
      }
      // The days either side are refused. These go one at a time, as one refusal fails a batch.
      await Promise.all(
        moments.flatMap((now) =>
          [1, -1].map((off) =>
            assertFails(
              setDoc(doc(db, 'days', addDays(londonDate(now), off)), written(now, 'wrong')),
            ),
          ),
        ),
      );
    }
  });
});
