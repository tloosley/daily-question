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

const A = 'a';
const B = 'b';
const TODAY = londonDate();
const PAST = addDays(TODAY, -10);

const rules = readFileSync(process.env.RULES_FILE ?? 'firestore.rules', 'utf8');
let env: RulesTestEnvironment;
/** The rules cannot tell people apart, so both people use the same connection. */
let db: Firestore;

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
async function given(write: (admin: Firestore) => Promise<unknown>) {
  await env.withSecurityRulesDisabled(async (context) => {
    await write(asDb(context.firestore()));
  });
}

const givenDay = (date: string, day: object = textDay) =>
  given((admin) => setDoc(doc(admin, 'days', date), day));

const givenAnswer = (date: string, uid: string, extra: object = {}) =>
  given(async (admin) => {
    const now = Timestamp.now();
    const content = { answer: `Answer from ${uid}`, createdAt: now, updatedAt: now, ...extra };
    await setDoc(doc(admin, 'answers', `${date}_${uid}`), { date, uid, ...content });
    await setDoc(doc(admin, 'status', `${date}_${uid}`), { date, uid, state: 'answered' });
  });

/** Answers in the way the app does: the answer and its status together. */
function answer(date: string, uid: string, extra: object = {}) {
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

const edit = (date: string, uid: string, extra: object = { answer: 'Waffles' }) =>
  updateDoc(doc(db, 'answers', `${date}_${uid}`), { updatedAt: serverTimestamp(), ...extra });

const react = (date: string, uid: string, extra: object = { emoji: '😂' }) =>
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
  db = asDb(env.unauthenticatedContext().firestore());
});

beforeEach(() => env.clearFirestore());

afterAll(() => env.cleanup());

describe('config/couple', () => {
  const couple = {
    members: [A, B],
    names: { [A]: 'Alex', [B]: 'Sam' },
    startDate: TODAY,
    anniversary: '09-12',
    birthdays: { [A]: '02-29', [B]: '11-20' },
  };
  const ref = () => doc(db, 'config', 'couple');

  it('can be written once, then only read', async () => {
    await assertSucceeds(getDoc(ref()));
    await assertSucceeds(setDoc(ref(), couple));
    expect((await assertSucceeds(getDoc(ref()))).data()).toEqual(couple);
    await assertFails(setDoc(ref(), { ...couple, anniversary: '01-01' }));
    await assertFails(updateDoc(ref(), { anniversary: '01-01' }));
    await assertFails(deleteDoc(ref()));
  });

  it('has valid contents', async () => {
    const bad = [
      { members: [B, A] },
      { members: [A, B, 'c'] },
      { names: { [A]: 'Alex' } },
      { names: { [A]: 'Alex', [B]: '' } },
      { names: { [A]: 'Alex', [B]: 'alex' } },
      { names: { [A]: 'Alex', [B]: 'x'.repeat(31) } },
      { names: { [A]: 'Alex', [B]: 'Sam', c: 'Kim' } },
      { startDate: addDays(TODAY, -1) },
      { startDate: 5 },
      { anniversary: '13-01' },
      { anniversary: '2020-09-12' },
      { birthdays: { [A]: '02-29', [B]: '11-32' } },
      { birthdays: { [A]: '02-29' } },
      { password: 'psst' },
    ];
    for (const extra of bad) await assertFails(setDoc(ref(), { ...couple, ...extra }));
    await assertSucceeds(setDoc(ref(), couple));
  });
});

describe('everything else', () => {
  it.each([
    ['config', 'other'],
    ['somethingElse', 'one'],
    ['stars/c/items', PAST],
  ])('%s/%s is closed', async (path, id) => {
    await given((admin) => setDoc(doc(admin, path, id), { hello: 'there' }));
    await assertFails(getDoc(doc(db, path, id)));
    await assertFails(getDocs(collection(db, path)));
    await assertFails(setDoc(doc(db, path, id), { hello: 'again' }));
    await assertFails(deleteDoc(doc(db, path, id)));
  });
});

describe('reading answers', () => {
  it('works one at a time, and never as a list', async () => {
    await givenDay(PAST);
    await assertSucceeds(getDoc(doc(db, 'answers', `${PAST}_${A}`)));
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    const snapshot = await assertSucceeds(getDoc(doc(db, 'answers', `${PAST}_${A}`)));
    expect(snapshot.data()).toMatchObject({ uid: A });
    await assertFails(getDocs(collection(db, 'answers')));
    await assertFails(getDocs(query(collection(db, 'answers'), where('uid', '==', B))));
    await assertFails(getDocs(query(collection(db, 'answers'), where('date', '==', PAST))));
  });
});

describe('writing answers', () => {
  beforeEach(() => givenDay(PAST));

  it('both can answer, with or without a guess', async () => {
    await assertSucceeds(answer(PAST, A));
    await assertSucceeds(answer(PAST, B, { guess: 'Toast' }));
  });

  it('an answer has to say whose it is, and there are only two people', async () => {
    await assertFails(answer(PAST, A, { uid: B }));
    await assertFails(answer(PAST, 'c'));
    await answer(PAST, A);
    await assertFails(edit(PAST, A, { uid: B }));
  });

  it('one can be edited until the partner answers, and add or remove a guess', async () => {
    await answer(PAST, A);
    await assertSucceeds(edit(PAST, A));
    await assertSucceeds(edit(PAST, A, { guess: 'Toast' }));
    await assertSucceeds(edit(PAST, A, { guess: deleteField() }));
  });

  it('neither can edit once both have answered', async () => {
    await answer(PAST, A);
    await answer(PAST, B);
    await assertFails(edit(PAST, A));
    await assertFails(edit(PAST, B));
    await assertFails(answer(PAST, A));
    await assertFails(edit(PAST, A, { guess: 'I knew it' }));
  });

  it('answers can never be deleted, before or after the reveal', async () => {
    await answer(PAST, A);
    await assertFails(deleteDoc(doc(db, 'answers', `${PAST}_${A}`)));
    await answer(PAST, B);
    await assertFails(deleteDoc(doc(db, 'answers', `${PAST}_${A}`)));
    await assertFails(deleteDoc(doc(db, 'status', `${PAST}_${A}`)));
  });

  it('an answer needs a question to belong to', async () => {
    await assertFails(answer(addDays(PAST, 1), A));
    await assertFails(answer(addDays(TODAY, 1), A));
  });

  it('an answer cannot be saved without telling the partner', async () => {
    const alone = { date: PAST, uid: A, answer: 'Quietly' };
    const times = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(db, 'answers', `${PAST}_${A}`), { ...alone, ...times }));
  });

  it('the ID, date and times have to be honest', async () => {
    const past = Timestamp.fromMillis(0);
    await assertFails(answer(PAST, A, { date: TODAY }));
    await assertFails(answer(PAST, A, { createdAt: past }));
    await assertFails(answer(PAST, A, { updatedAt: past }));
    await answer(PAST, A);
    await assertFails(edit(PAST, A, { createdAt: serverTimestamp() }));
    await assertFails(edit(PAST, A, { updatedAt: past }));
    await assertFails(edit(PAST, A, { date: TODAY }));
    const odd = { date: PAST, uid: A, answer: 'x', ...{ createdAt: serverTimestamp() } };
    await assertFails(setDoc(doc(db, 'answers', `${PAST}-${A}`), odd));
    await assertFails(setDoc(doc(db, 'answers', 'nonsense'), odd));
  });

  it('text answers are 1 to 2,000 characters, with no extra fields', async () => {
    await assertFails(answer(PAST, A, { answer: '' }));
    await assertFails(answer(PAST, A, { answer: 'x'.repeat(2001) }));
    await assertFails(answer(PAST, A, { guess: 'x'.repeat(2001) }));
    await assertFails(answer(PAST, A, { answer: 5 }));
    await assertFails(answer(PAST, A, { answer: { text: 'x' } }));
    await assertFails(answer(PAST, A, { note: 'psst' }));
    await assertSucceeds(answer(PAST, A, { answer: 'x'.repeat(2000), guess: 'x'.repeat(2000) }));
  });
});

describe('answers that suit the question', () => {
  it.each([
    ['who', { type: 'who' }, [A, B, 'both'], ['c', 'me', 'Me', 1, '']],
    ['pick', { type: 'pick', options: ['Dogs', 'Cats'] }, ['Dogs', 'Cats'], ['Fish', 0, '']],
    ['scale', { type: 'scale' }, [1, 10], [0, 11, 5.5, '5', -1]],
  ])('%s', async (_, day, good, bad) => {
    await givenDay(PAST, { ...textDay, ...day });
    for (const value of bad) {
      await assertFails(answer(PAST, A, { answer: value }));
      await assertFails(answer(PAST, A, { answer: good[0], guess: value }));
    }
    await assertSucceeds(answer(PAST, A, { answer: good[0], guess: good[1] }));
    for (const value of good) await assertSucceeds(edit(PAST, A, { answer: value, guess: value }));
  });
});

describe('status', () => {
  const status = (uid: string, extra: object) =>
    setDoc(doc(db, 'status', `${PAST}_${uid}`), { date: PAST, uid, ...extra });

  beforeEach(() => givenDay(PAST));

  it('cannot claim an answer that does not exist', async () => {
    await assertFails(status(A, { state: 'answered' }));
    await givenAnswer(PAST, B);
    await assertFails(status(A, { state: 'answered' }));
  });

  it('cannot contain answer text or an unknown state', async () => {
    await assertFails(status(A, { state: 'skipped', answer: 'Pancakes' }));
    await assertFails(status(A, { state: 'I said pancakes' }));
    await assertFails(status(A, {}));
  });

  it('can be read and queried', async () => {
    await givenAnswer(PAST, B);
    await assertSucceeds(getDoc(doc(db, 'status', `${PAST}_${B}`)));
    const ids = [`${PAST}_${A}`, `${PAST}_${B}`];
    const found = await assertSucceeds(
      getDocs(query(collection(db, 'status'), where(documentId(), 'in', ids))),
    );
    expect(found.size).toBe(1);
  });

  it('a skipped day can be answered later, but not the other way round', async () => {
    await assertSucceeds(status(A, { state: 'skipped' }));
    await assertSucceeds(answer(PAST, A));
    await assertFails(status(A, { state: 'skipped' }));
  });

  it('needs a question', async () => {
    const date = addDays(TODAY, 1);
    await assertFails(
      setDoc(doc(db, 'status', `${date}_${A}`), { date, uid: A, state: 'skipped' }),
    );
  });
});

describe('reactions', () => {
  beforeEach(() => givenDay(PAST));

  it('are rejected until both have answered', async () => {
    await assertFails(react(PAST, A));
    await givenAnswer(PAST, B);
    await assertFails(react(PAST, A));
    await assertFails(react(PAST, B));
    await givenAnswer(PAST, A);
    await assertSucceeds(react(PAST, A));
    await assertSucceeds(react(PAST, B));
  });

  it('can be changed and read, but not deleted', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    await assertSucceeds(react(PAST, A));
    await assertSucceeds(react(PAST, A, { emoji: '❤️', comment: 'Ha' }));
    await assertSucceeds(getDoc(doc(db, 'reactions', `${PAST}_${A}`)));
    const recent = where('updatedAt', '>', Timestamp.fromMillis(0));
    await assertSucceeds(getDocs(query(collection(db, 'reactions'), recent)));
    await assertFails(react(PAST, A, { uid: B }));
    await assertFails(deleteDoc(doc(db, 'reactions', `${PAST}_${A}`)));
  });

  it('have valid contents', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B);
    await assertFails(react(PAST, A, { emoji: 'a whole sentence' }));
    await assertFails(react(PAST, A, { comment: 'x'.repeat(501) }));
    await assertFails(react(PAST, A, { comment: '' }));
    await assertFails(react(PAST, A, { score: 5 }));
    await assertFails(react(PAST, A, { updatedAt: Timestamp.fromMillis(0) }));
    await assertSucceeds(react(PAST, A, { comment: 'x'.repeat(500) }));
  });

  it('can judge a guess only if the partner made one, in words', async () => {
    await givenAnswer(PAST, A);
    await givenAnswer(PAST, B, { guess: 'Toast' });
    await assertSucceeds(react(PAST, A, { judgement: 'close' }));
    await assertFails(react(PAST, A, { judgement: 'genius' }));
    await assertFails(react(PAST, B, { judgement: 'close' }));

    const other = addDays(PAST, 1);
    await givenDay(other, pickDay);
    await givenAnswer(other, A, { answer: 'Dogs' });
    await givenAnswer(other, B, { answer: 'Dogs', guess: 'Dogs' });
    await assertFails(react(other, A, { judgement: 'close' }));
  });
});

describe('days', () => {
  const create = (date: string, extra: object = {}) =>
    setDoc(doc(db, 'days', date), { ...textDay, ...extra });

  it("today's can be created once, then never changed or deleted", async () => {
    await assertSucceeds(create(TODAY));
    await assertFails(create(TODAY, { text: 'Something else?' }));
    await assertFails(updateDoc(doc(db, 'days', TODAY), { text: 'Something else?' }));
    await assertFails(deleteDoc(doc(db, 'days', TODAY)));
    await assertSucceeds(getDoc(doc(db, 'days', TODAY)));
  });

  it('cannot be created for any other date', async () => {
    for (const date of [addDays(TODAY, 1), addDays(TODAY, -1), '2020-02-30', 'today']) {
      await assertFails(create(date));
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
    for (const extra of bad) await assertFails(create(TODAY, extra));
    await assertSucceeds(create(TODAY, { ...pickDay, depth: null }));
  });

  it('can be read by date range', async () => {
    await givenDay(PAST);
    const range = query(
      collection(db, 'days'),
      where(documentId(), '>=', addDays(PAST, -5)),
      where(documentId(), '<=', TODAY),
    );
    expect((await assertSucceeds(getDocs(range))).size).toBe(1);
  });
});

describe('home-made questions', () => {
  const mine = { authorUid: A, text: 'Who snores?', type: 'who', createdAt: serverTimestamp() };
  const write = (extra: object = {}) =>
    setDoc(doc(db, 'customQuestions', 'one'), { ...mine, ...extra });
  const ask = (usedOn = TODAY, extra: object = {}) => {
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

  it('have valid contents', async () => {
    await assertFails(write({ authorUid: 'c' }));
    await assertFails(write({ text: '' }));
    await assertFails(write({ text: 'x'.repeat(301) }));
    await assertFails(write({ type: 'pick' }));
    await assertFails(write({ options: ['A', 'B'] }));
    await assertFails(write({ usedOn: TODAY }));
    await assertFails(write({ createdAt: Timestamp.fromMillis(0) }));
    await assertSucceeds(write({ type: 'pick', options: ['A', 'B'] }));
  });

  it('can be asked once, as written', async () => {
    await write();
    await assertFails(ask(addDays(TODAY, 1)));
    await assertFails(ask(TODAY, { text: 'Who snores louder?' }));
    await assertSucceeds(ask());
    await assertFails(updateDoc(doc(db, 'customQuestions', 'one'), { usedOn: deleteField() }));
  });

  it('cannot be marked as used without being asked, or asked without being marked', async () => {
    await write();
    await assertFails(updateDoc(doc(db, 'customQuestions', 'one'), { usedOn: TODAY }));
    await assertFails(setDoc(doc(db, 'days', TODAY), { ...textDay, questionId: 'CUS-one' }));
  });

  it('can be deleted until they are used, and never edited', async () => {
    await write();
    await assertFails(updateDoc(doc(db, 'customQuestions', 'one'), { text: 'Who?' }));
    await assertSucceeds(deleteDoc(doc(db, 'customQuestions', 'one')));
    await write();
    await ask();
    await assertFails(deleteDoc(doc(db, 'customQuestions', 'one')));
  });
});

describe('stars', () => {
  const star = (uid: string, date = PAST) =>
    setDoc(doc(db, `stars/${uid}/items`, date), { date, createdAt: serverTimestamp() });

  it('can be added once both have answered, listed and removed', async () => {
    await givenDay(PAST);
    await givenAnswer(PAST, A);
    await assertFails(star(A));
    await givenAnswer(PAST, B);
    await assertSucceeds(star(A));
    await assertSucceeds(getDocs(collection(db, `stars/${A}/items`)));
    await assertFails(setDoc(doc(db, `stars/${A}/items`, PAST), { date: PAST, note: 'psst' }));
    await assertSucceeds(deleteDoc(doc(db, `stars/${A}/items`, PAST)));
  });
});
