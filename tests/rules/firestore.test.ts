import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, londonDate } from '../../src/lib/dates.ts';

const A = 'uidOfPersonA';
const B = 'uid_of_person_B'; // Underscores, to prove that IDs are not split on them.
const STRANGER = 'uidOfSomeoneElse';
const TODAY = londonDate();
const PAST = addDays(TODAY, -10);

const rules = readFileSync(process.env.RULES_FILE ?? 'firestore.rules', 'utf8');
let env: RulesTestEnvironment;
let a: Firestore;
let b: Firestore;
let stranger: Firestore;
let nobody: Firestore;

const asDb = (value: unknown) => value as Firestore;

const textDay = {
  questionId: 'FAV-01',
  text: 'What is your favourite way to spend a free Saturday?',
  type: 'text',
  options: null,
  category: 'FAV',
  depth: 1,
};
const pickDay = { ...textDay, questionId: 'FAV-18', type: 'pick', options: ['Dogs', 'Cats'] };

/** Writes that skip the rules, for setting the scene. */
async function given(write: (db: Firestore) => Promise<unknown>) {
  await env.withSecurityRulesDisabled(async (context) => {
    await write(asDb(context.firestore()));
  });
}

const givenDay = (date: string, day: object = textDay) =>
  given((db) => setDoc(doc(db, 'days', date), day));

const givenAnswer = (date: string, uid: string, extra: object = {}) =>
  given(async (db) => {
    const now = Timestamp.now();
    const content = { answer: `Answer from ${uid}`, createdAt: now, updatedAt: now, ...extra };
    await setDoc(doc(db, 'answers', `${date}_${uid}`), { date, uid, ...content });
    await setDoc(doc(db, 'status', `${date}_${uid}`), { date, uid, state: 'answered' });
  });

/** Answers in the way the app does: the answer and its status together. */
function answer(db: Firestore, date: string, uid: string, extra: object = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'answers', `${date}_${uid}`), {
    date,
    uid,
    answer: 'Pancakes',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...extra,
  });
  batch.set(doc(db, 'status', `${date}_${uid}`), { date, uid, state: 'answered' });
  return batch.commit();
}

const edit = (db: Firestore, date: string, uid: string, extra: object = { answer: 'Waffles' }) =>
  updateDoc(doc(db, 'answers', `${date}_${uid}`), { updatedAt: serverTimestamp(), ...extra });

const react = (db: Firestore, date: string, uid: string, extra: object = { emoji: '😂' }) =>
  setDoc(doc(db, 'reactions', `${date}_${uid}`), {
    date,
    uid,
    updatedAt: serverTimestamp(),
    ...extra,
  });

beforeAll(async () => {
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: `demo-daily-question-${process.env.RULES_RUN ?? 'main'}`,
    firestore: { rules },
  });
  a = asDb(env.authenticatedContext(A).firestore());
  b = asDb(env.authenticatedContext(B).firestore());
  stranger = asDb(env.authenticatedContext(STRANGER).firestore());
  nobody = asDb(env.unauthenticatedContext().firestore());
});

beforeEach(async () => {
  await env.clearFirestore();
  await given((db) =>
    setDoc(doc(db, 'config', 'couple'), {
      members: [A, B],
      names: { [A]: 'Person A', [B]: 'Person B' },
      startDate: addDays(TODAY, -30),
      anniversary: '09-12',
      birthdays: { [A]: '04-03', [B]: '11-20' },
    }),
  );
});

afterAll(() => env.cleanup());

describe('strangers', () => {
  const everything = [
    ['config', 'couple'],
    ['days', PAST],
    ['answers', `${PAST}_${A}`],
    ['status', `${PAST}_${A}`],
    ['reactions', `${PAST}_${A}`],
    ['customQuestions', 'one'],
    [`stars/${A}/items`, PAST],
    ['somethingElse', 'one'],
  ] as const;

  beforeEach(async () => {
    await givenDay(PAST);
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    await given(async (db) => {
      await setDoc(doc(db, 'reactions', `${PAST}_${A}`), { emoji: '😂' });
      await setDoc(doc(db, 'customQuestions', 'one'), { authorUid: A });
      await setDoc(doc(db, `stars/${A}/items`, PAST), { date: PAST });
      await setDoc(doc(db, 'somethingElse', 'one'), {});
    });
  });

  it.each(everything)('cannot read or write %s', async (path, id) => {
    for (const db of [stranger, nobody]) {
      await assertFails(getDoc(doc(db, path, id)));
      await assertFails(getDocs(collection(db, path)));
      await assertFails(setDoc(doc(db, path, id), { hello: 'there' }));
      await assertFails(deleteDoc(doc(db, path, id)));
    }
  });

  it('cannot answer, even with a well-formed document', async () => {
    await assertFails(answer(stranger, PAST, STRANGER));
  });

  it('nobody gets in when config/couple is missing', async () => {
    await given((db) => deleteDoc(doc(db, 'config', 'couple')));
    await assertFails(getDoc(doc(a, 'config', 'couple')));
    await assertFails(getDoc(doc(a, 'days', PAST)));
  });

  it('nobody gets in when config/couple lists more than two people', async () => {
    await given((db) => updateDoc(doc(db, 'config', 'couple'), { members: [A, B, STRANGER] }));
    await assertFails(getDoc(doc(stranger, 'days', PAST)));
    await assertFails(getDoc(doc(a, 'days', PAST)));
  });
});

describe('config', () => {
  it('can be read by both members and written by neither', async () => {
    for (const db of [a, b]) {
      await assertSucceeds(getDoc(doc(db, 'config', 'couple')));
      await assertFails(updateDoc(doc(db, 'config', 'couple'), { startDate: '2020-01-01' }));
      await assertFails(deleteDoc(doc(db, 'config', 'couple')));
      await assertFails(setDoc(doc(db, 'config', 'other'), { members: [A] }));
    }
  });
});

describe('reading answers', () => {
  beforeEach(() => givenDay(PAST));

  it('A can read their own answer, and look for one that is not there', async () => {
    await assertSucceeds(getDoc(doc(a, 'answers', `${PAST}_${A}`)));
    await givenAnswer(PAST, A);
    await assertSucceeds(getDoc(doc(a, 'answers', `${PAST}_${A}`)));
  });

  it("A cannot read B's answer before answering", async () => {
    await givenAnswer(PAST, B);
    await assertFails(getDoc(doc(a, 'answers', `${PAST}_${B}`)));
  });

  it("A can read B's answer after answering", async () => {
    await givenAnswer(PAST, B);
    await assertSucceeds(answer(a, PAST, A));
    const snapshot = await assertSucceeds(getDoc(doc(a, 'answers', `${PAST}_${B}`)));
    expect(snapshot.data()).toMatchObject({ uid: B });
  });

  it('answering one day does not open another', async () => {
    const other = addDays(PAST, 1);
    await givenDay(other);
    await givenAnswer(PAST, A);
    await givenAnswer(other, B);
    await assertFails(getDoc(doc(a, 'answers', `${other}_${B}`)));
  });

  it("skipping does not open the partner's answer", async () => {
    await givenAnswer(PAST, B);
    await assertSucceeds(
      setDoc(doc(a, 'status', `${PAST}_${A}`), { date: PAST, uid: A, state: 'skipped' }),
    );
    await assertFails(getDoc(doc(a, 'answers', `${PAST}_${B}`)));
  });

  it('answers cannot be listed or queried', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    await assertFails(getDocs(collection(a, 'answers')));
    await assertFails(getDocs(query(collection(a, 'answers'), where('uid', '==', B))));
    await assertFails(getDocs(query(collection(a, 'answers'), where('date', '==', PAST))));
  });
});

describe('writing answers', () => {
  beforeEach(() => givenDay(PAST));

  it('A can answer, with or without a guess', async () => {
    await assertSucceeds(answer(a, PAST, A));
    await assertSucceeds(answer(b, PAST, B, { guess: 'Toast' }));
  });

  it('A cannot write as B', async () => {
    await assertFails(answer(a, PAST, B));
    await assertFails(answer(a, PAST, A, { uid: B }));
    await givenAnswer(PAST, B);
    await assertFails(edit(a, PAST, B));
    await assertFails(
      setDoc(doc(a, 'status', `${PAST}_${B}`), { date: PAST, uid: B, state: 'skipped' }),
    );
  });

  it('A can edit until B answers, and add or remove a guess', async () => {
    await answer(a, PAST, A);
    await assertSucceeds(edit(a, PAST, A));
    await assertSucceeds(edit(a, PAST, A, { guess: 'Toast' }));
    await assertSucceeds(edit(a, PAST, A, { guess: deleteField() }));
  });

  it('neither can edit once both have answered', async () => {
    await answer(a, PAST, A);
    await answer(b, PAST, B);
    await assertFails(edit(a, PAST, A));
    await assertFails(edit(b, PAST, B));
    await assertFails(answer(a, PAST, A));
    await assertFails(edit(a, PAST, A, { guess: 'I knew it' }));
  });

  it('answers can never be deleted, before or after the reveal', async () => {
    await answer(a, PAST, A);
    await assertFails(deleteDoc(doc(a, 'answers', `${PAST}_${A}`)));
    await answer(b, PAST, B);
    await assertFails(deleteDoc(doc(a, 'answers', `${PAST}_${A}`)));
    await assertFails(deleteDoc(doc(a, 'status', `${PAST}_${A}`)));
  });

  it('an answer needs a question to belong to', async () => {
    await assertFails(answer(a, addDays(PAST, 1), A));
    await assertFails(answer(a, addDays(TODAY, 1), A));
  });

  it('an answer cannot be saved without telling the partner', async () => {
    const alone = { date: PAST, uid: A, answer: 'Quietly' };
    const times = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(a, 'answers', `${PAST}_${A}`), { ...alone, ...times }));
  });

  it('the ID, date and times have to be honest', async () => {
    const past = Timestamp.fromMillis(0);
    await assertFails(answer(a, PAST, A, { date: TODAY }));
    await assertFails(answer(a, PAST, A, { createdAt: past }));
    await assertFails(answer(a, PAST, A, { updatedAt: past }));
    await answer(a, PAST, A);
    await assertFails(edit(a, PAST, A, { createdAt: serverTimestamp() }));
    await assertFails(edit(a, PAST, A, { updatedAt: past }));
    await assertFails(edit(a, PAST, A, { date: TODAY }));
    const odd = { date: PAST, uid: A, answer: 'x', ...{ createdAt: serverTimestamp() } };
    await assertFails(setDoc(doc(a, 'answers', `${PAST}-${A}`), odd));
    await assertFails(setDoc(doc(a, 'answers', 'nonsense'), odd));
  });

  it('text answers are 1 to 2,000 characters, with no extra fields', async () => {
    await assertFails(answer(a, PAST, A, { answer: '' }));
    await assertFails(answer(a, PAST, A, { answer: 'x'.repeat(2001) }));
    await assertFails(answer(a, PAST, A, { guess: 'x'.repeat(2001) }));
    await assertFails(answer(a, PAST, A, { answer: 5 }));
    await assertFails(answer(a, PAST, A, { answer: { text: 'x' } }));
    await assertFails(answer(a, PAST, A, { note: 'psst' }));
    await assertSucceeds(answer(a, PAST, A, { answer: 'x'.repeat(2000), guess: 'x'.repeat(2000) }));
  });
});

describe('answers that suit the question', () => {
  it.each([
    ['who', { type: 'who' }, [A, B, 'both'], [STRANGER, 'me', 'Me', 1, '']],
    ['pick', { type: 'pick', options: ['Dogs', 'Cats'] }, ['Dogs', 'Cats'], ['Fish', 0, '']],
    ['scale', { type: 'scale' }, [1, 10], [0, 11, 5.5, '5', -1]],
  ])('%s', async (_, day, good, bad) => {
    await givenDay(PAST, { ...textDay, ...day });
    for (const value of bad) {
      await assertFails(answer(a, PAST, A, { answer: value }));
      await assertFails(answer(a, PAST, A, { answer: good[0], guess: value }));
    }
    await assertSucceeds(answer(a, PAST, A, { answer: good[0], guess: good[1] }));
    for (const value of good)
      await assertSucceeds(edit(a, PAST, A, { answer: value, guess: value }));
  });
});

describe('status', () => {
  const status = (db: Firestore, uid: string, extra: object) =>
    setDoc(doc(db, 'status', `${PAST}_${uid}`), { date: PAST, uid, ...extra });

  beforeEach(() => givenDay(PAST));

  it('cannot claim an answer that does not exist', async () => {
    await assertFails(status(a, A, { state: 'answered' }));
    await givenAnswer(PAST, B);
    await assertFails(status(a, A, { state: 'answered' }));
  });

  it('cannot contain answer text or an unknown state', async () => {
    await assertFails(status(a, A, { state: 'skipped', answer: 'Pancakes' }));
    await assertFails(status(a, A, { state: 'I said pancakes' }));
    await assertFails(status(a, A, {}));
  });

  it('can be read and queried by both members', async () => {
    await givenAnswer(PAST, B);
    await assertSucceeds(getDoc(doc(a, 'status', `${PAST}_${B}`)));
    const ids = [`${PAST}_${A}`, `${PAST}_${B}`];
    const found = await assertSucceeds(
      getDocs(query(collection(a, 'status'), where(documentId(), 'in', ids))),
    );
    expect(found.size).toBe(1);
  });

  it('a skipped day can be answered later, but not the other way round', async () => {
    await assertSucceeds(status(a, A, { state: 'skipped' }));
    await assertSucceeds(answer(a, PAST, A));
    await assertFails(status(a, A, { state: 'skipped' }));
  });

  it('needs a question', async () => {
    const date = addDays(TODAY, 1);
    await assertFails(setDoc(doc(a, 'status', `${date}_${A}`), { date, uid: A, state: 'skipped' }));
  });
});

describe('reactions', () => {
  beforeEach(() => givenDay(PAST));

  it('are rejected until both have answered', async () => {
    await assertFails(react(a, PAST, A));
    await givenAnswer(PAST, B);
    await assertFails(react(a, PAST, A));
    await assertFails(react(b, PAST, B));
    await givenAnswer(PAST, A);
    await assertSucceeds(react(a, PAST, A));
    await assertSucceeds(react(b, PAST, B));
  });

  it('can be changed and read by both, but only written as yourself', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    await assertSucceeds(react(a, PAST, A));
    await assertSucceeds(react(a, PAST, A, { emoji: '❤️', comment: 'Ha' }));
    await assertSucceeds(getDoc(doc(b, 'reactions', `${PAST}_${A}`)));
    const recent = where('updatedAt', '>', Timestamp.fromMillis(0));
    await assertSucceeds(getDocs(query(collection(b, 'reactions'), recent)));
    await assertFails(react(a, PAST, B));
    await assertFails(deleteDoc(doc(b, 'reactions', `${PAST}_${A}`)));
  });

  it('have valid contents', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    await assertFails(react(a, PAST, A, { emoji: 'a whole sentence' }));
    await assertFails(react(a, PAST, A, { comment: 'x'.repeat(501) }));
    await assertFails(react(a, PAST, A, { comment: '' }));
    await assertFails(react(a, PAST, A, { score: 5 }));
    await assertFails(react(a, PAST, A, { updatedAt: Timestamp.fromMillis(0) }));
    await assertSucceeds(react(a, PAST, A, { comment: 'x'.repeat(500) }));
  });

  it('can judge a guess only if the partner made one, in words', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B, { guess: 'Toast' });
    await assertSucceeds(react(a, PAST, A, { judgement: 'close' }));
    await assertFails(react(a, PAST, A, { judgement: 'genius' }));
    await assertFails(react(b, PAST, B, { judgement: 'close' }));

    const other = addDays(PAST, 1);
    await givenDay(other, pickDay);
    await givenAnswer(other, A, { answer: 'Dogs' });
    await givenAnswer(other, B, { answer: 'Dogs', guess: 'Dogs' });
    await assertFails(react(a, other, A, { judgement: 'close' }));
  });
});

describe('days', () => {
  const create = (db: Firestore, date: string, extra: object = {}) =>
    setDoc(doc(db, 'days', date), { ...textDay, ...extra });

  it("today's can be created once, then never changed or deleted", async () => {
    await assertSucceeds(create(a, TODAY));
    await assertFails(create(b, TODAY, { text: 'Something else?' }));
    await assertFails(updateDoc(doc(a, 'days', TODAY), { text: 'Something else?' }));
    await assertFails(deleteDoc(doc(a, 'days', TODAY)));
    await assertSucceeds(getDoc(doc(b, 'days', TODAY)));
  });

  it('cannot be created for any other date', async () => {
    for (const date of [addDays(TODAY, 1), addDays(TODAY, -1), '2020-02-30', 'today']) {
      await assertFails(create(a, date));
    }
  });

  it('have valid contents', async () => {
    const bad = [
      { text: '' },
      { text: 'x'.repeat(501) },
      { text: 5 },
      { type: 'essay' },
      { depth: 4 },
      { depth: '1' },
      { options: ['A', 'B'] },
      { type: 'pick' },
      { type: 'pick', options: ['A'] },
      { type: 'pick', options: ['A', 'A'] },
      { type: 'pick', options: ['A', 5] },
      { category: 'x'.repeat(11) },
      { questionId: '' },
      { answer: 'psst' },
    ];
    for (const extra of bad) await assertFails(create(a, TODAY, extra));
    await assertSucceeds(create(a, TODAY, { ...pickDay, depth: null }));
  });

  it('can be read by date range', async () => {
    await givenDay(PAST);
    const range = query(
      collection(a, 'days'),
      where(documentId(), '>=', addDays(PAST, -5)),
      where(documentId(), '<=', TODAY),
    );
    expect((await assertSucceeds(getDocs(range))).size).toBe(1);
  });
});

describe('home-made questions', () => {
  const mine = { authorUid: A, text: 'Who snores?', type: 'who', createdAt: serverTimestamp() };
  const write = (db: Firestore, extra: object = {}) =>
    setDoc(doc(db, 'customQuestions', 'one'), { ...mine, ...extra });
  const ask = (db: Firestore, usedOn = TODAY, extra: object = {}) => {
    const batch = writeBatch(db);
    const day = {
      ...textDay,
      questionId: 'CUS-one',
      text: mine.text,
      type: 'who',
      category: 'CUS',
      depth: null,
    };
    batch.set(doc(db, 'days', TODAY), { ...day, ...extra });
    batch.update(doc(db, 'customQuestions', 'one'), { usedOn });
    return batch.commit();
  };

  it('can be written as yourself, with valid contents', async () => {
    await assertFails(write(b));
    await assertFails(write(a, { text: '' }));
    await assertFails(write(a, { text: 'x'.repeat(301) }));
    await assertFails(write(a, { type: 'pick' }));
    await assertFails(write(a, { options: ['A', 'B'] }));
    await assertFails(write(a, { usedOn: TODAY }));
    await assertFails(write(a, { createdAt: Timestamp.fromMillis(0) }));
    await assertSucceeds(write(a, { type: 'pick', options: ['A', 'B'] }));
  });

  it('can be asked by either member, once, as written', async () => {
    await write(a);
    await assertFails(ask(b, addDays(TODAY, 1)));
    await assertFails(ask(b, TODAY, { text: 'Who snores louder?' }));
    await assertSucceeds(ask(b));
    await assertFails(updateDoc(doc(a, 'customQuestions', 'one'), { usedOn: deleteField() }));
  });

  it('cannot be marked as used without being asked, or asked without being marked', async () => {
    await write(a);
    await assertFails(updateDoc(doc(b, 'customQuestions', 'one'), { usedOn: TODAY }));
    await assertFails(setDoc(doc(b, 'days', TODAY), { ...textDay, questionId: 'CUS-one' }));
  });

  it('can be deleted by their author until they are used, and never edited', async () => {
    await write(a);
    await assertFails(updateDoc(doc(a, 'customQuestions', 'one'), { text: 'Who?' }));
    await assertFails(deleteDoc(doc(b, 'customQuestions', 'one')));
    await assertSucceeds(deleteDoc(doc(a, 'customQuestions', 'one')));
    await write(a);
    await ask(a);
    await assertFails(deleteDoc(doc(a, 'customQuestions', 'one')));
  });
});

describe('stars', () => {
  const star = (db: Firestore, uid: string, date = PAST) =>
    setDoc(doc(db, `stars/${uid}/items`, date), { date, createdAt: serverTimestamp() });

  it('are private to their owner', async () => {
    await givenDay(PAST);
    await givenAnswer(PAST, A);
    await assertFails(star(a, A));
    await givenAnswer(PAST, B);
    await assertSucceeds(star(a, A));
    await assertSucceeds(getDocs(collection(a, `stars/${A}/items`)));
    await assertFails(getDoc(doc(b, `stars/${A}/items`, PAST)));
    await assertFails(getDocs(collection(b, `stars/${A}/items`)));
    await assertFails(star(b, A));
    await assertFails(deleteDoc(doc(b, `stars/${A}/items`, PAST)));
    await assertSucceeds(deleteDoc(doc(a, `stars/${A}/items`, PAST)));
  });
});
