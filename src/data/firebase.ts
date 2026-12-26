import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  CACHE_SIZE_UNLIMITED,
  clearIndexedDbPersistence,
  collection,
  connectFirestoreEmulator,
  deleteField,
  doc,
  documentId,
  getDocFromCache,
  getDocFromServer,
  getDocs,
  getDocsFromCache,
  getDocsFromServer,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  runTransaction,
  serverTimestamp,
  terminate,
  Timestamp,
  where,
  type DocumentData,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { QUESTIONS } from '../generated/questions.ts';
import { answerId } from '../lib/answers.ts';
import { parseCouple } from '../lib/couple.ts';
import { addDays, londonDate } from '../lib/dates.ts';
import { isOffline, isRefused, OfflineError } from '../lib/errors.ts';
import { chooseQuestion, CUSTOM, customQuestionId } from '../lib/select.ts';
import { removeAllDrafts } from '../lib/storage.ts';
import type { Answer, CustomQuestion, Day, Reaction, Status } from '../lib/types.ts';
import type { Backend, Documents } from './backend.ts';
import { isClearDue, readNotes, removeNotes, setClearDue, writeNotes } from './cache.ts';

const millis = (value: unknown) => (value instanceof Timestamp ? value.toMillis() : Date.now());

const toDay = (id: string, data: DocumentData) => ({ ...data, date: id }) as Day;

const decode: { [K in keyof Documents]: (id: string, data: DocumentData) => Documents[K] } = {
  days: toDay,
  answers: (_, data) =>
    ({
      ...data,
      createdAt: millis(data.createdAt),
      updatedAt: millis(data.updatedAt),
    }) as Answer,
  status: (_, data) => data as Status,
  reactions: (_, data) => data as Reaction,
};

const toCustom = (id: string, data: DocumentData) =>
  ({ ...data, id, createdAt: millis(data.createdAt) }) as CustomQuestion;

/** The most document IDs Firestore accepts in one query. */
const MAX_IDS = 30;

function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );
}

export function createFirebaseBackend(config: FirebaseOptions, useEmulators: boolean): Backend {
  const app = initializeApp(config);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  });
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
      // A few kilobytes a day, so nothing needs to be thrown away.
      cacheSizeBytes: CACHE_SIZE_UNLIMITED,
    }),
  });
  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  const days = collection(db, 'days');
  const customs = collection(db, 'customQuestions');
  const statuses = collection(db, 'status');

  /** Has to finish before anything else touches the database. */
  const ready = (async () => {
    if (!isClearDue()) return;
    removeNotes();
    await clearIndexedDbPersistence(db);
    setClearDue(false);
  })().catch(() => undefined);

  /** Saving always needs a connection. Without this check, a transaction would keep retrying. */
  function requireConnection() {
    if (!navigator.onLine) throw new OfflineError();
  }

  /** Empties this device and starts again. The page reloads, so nothing after this runs. */
  async function clearDevice() {
    removeNotes();
    setClearDue(true);
    try {
      await terminate(db);
      await clearIndexedDbPersistence(db);
      setClearDue(false);
    } catch {
      // Another tab has it open. It will be cleared the next time the app starts.
    }
    window.location.reload();
    await new Promise(() => undefined);
  }

  /** Makes sure the cache holds every question from `from` up to yesterday. */
  async function syncDays(from: string) {
    const uid = auth.currentUser?.uid ?? '';
    const yesterday = addDays(londonDate(), -1);
    const known = readNotes()?.days;
    const gaps = known
      ? [
          [from, addDays(known.from, -1)],
          [addDays(known.to, 1), yesterday],
        ]
      : [[from, yesterday]];
    await Promise.all(
      gaps
        .filter(([start, end]) => start! <= end!)
        .map(([start, end]) =>
          getDocsFromServer(
            query(days, where(documentId(), '>=', start), where(documentId(), '<=', end)),
          ),
        ),
    );
    // Yesterday is always read again, in case this device's clock is a little fast and the other
    // person was still able to open it.
    const settled = addDays(yesterday, -1);
    const start = known && known.from < from ? known.from : from;
    if (start <= settled) writeNotes({ ...readNotes(), uid, days: { from: start, to: settled } });
  }

  /** Runs something that improves on the cache, and carries on without it if offline. */
  async function ifOnline(action: () => Promise<unknown>) {
    try {
      requireConnection();
      await action();
    } catch (error) {
      if (!isOffline(error)) throw error;
    }
  }

  return {
    onAccount(callback) {
      let stop = () => undefined as void;
      let cancelled = false;
      void ready.then(() => {
        if (cancelled) return;
        stop = onAuthStateChanged(auth, (user) => {
          const owner = readNotes()?.uid;
          if (user && owner && owner !== user.uid) {
            // Someone else was signed in here, and what they could read is still in the cache.
            void clearDevice();
            return;
          }
          callback(user && { uid: user.uid, email: user.email ?? '' });
        });
      });
      return () => {
        cancelled = true;
        stop();
      };
    },

    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email, password);
    },

    sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),

    async signOut() {
      await signOut(auth);
      removeAllDrafts();
      await clearDevice();
    },

    async cachedCouple() {
      const uid = auth.currentUser?.uid ?? '';
      try {
        const snapshot = await getDocFromCache(doc(db, 'config', 'couple'));
        if (snapshot.exists()) return parseCouple(snapshot.data());
      } catch {
        // Not in the cache, or not valid when it was. Either way, ask the server.
      }
      // An empty cache makes any notes about it wrong.
      writeNotes({ uid });
      return null;
    },

    async loadCouple() {
      try {
        const snapshot = await getDocFromServer(doc(db, 'config', 'couple'));
        return parseCouple(snapshot.data());
      } catch (error) {
        if (isRefused(error)) return null;
        throw error;
      }
    },

    observe(name, id, live, onValue, onError) {
      const ref = doc(db, name, id);
      const read = (snapshot: DocumentSnapshot) => {
        const data = snapshot.data({ serverTimestamps: 'estimate' });
        if (data) onValue(decode[name](id, data));
        else onValue(snapshot.metadata.fromCache ? undefined : null);
      };
      if (live) return onSnapshot(ref, { includeMetadataChanges: true }, read, onError);

      let active = true;
      void (async () => {
        const cached = await getDocFromCache(ref).catch(() => null);
        if (!active) return;
        if (cached?.exists()) {
          read(cached);
          if (name === 'days') return; // Questions never change.
        }
        try {
          requireConnection();
          const fresh = await getDocFromServer(ref);
          if (active) read(fresh);
        } catch (error) {
          if (!active) return;
          if (!isOffline(error)) onError(error);
          else if (!cached?.exists()) onValue(undefined);
        }
      })();
      return () => {
        active = false;
      };
    },

    async createDay(date, couple) {
      requireConnection();
      const [, homemade] = await Promise.all([syncDays(couple.startDate), getDocsFromServer(customs)]);
      const past = await getDocsFromCache(query(days, where(documentId(), '>=', couple.startDate)));
      const history = past.docs.map((d) => toDay(d.id, d.data())).filter((d) => d.date < date);

      await runTransaction(db, async (transaction) => {
        const dayRef = doc(days, date);
        if ((await transaction.get(dayRef)).exists()) return;

        let available = homemade.docs.map((d) => toCustom(d.id, d.data()));
        for (;;) {
          const choice = chooseQuestion({ date, couple, history, customs: available, bank: QUESTIONS });
          if (choice.category === CUSTOM) {
            const custom = available.find((q) => customQuestionId(q.id) === choice.questionId)!;
            const customRef = doc(customs, custom.id);
            const current = await transaction.get(customRef);
            if (!current.exists() || current.data().usedOn) {
              // Deleted a moment ago by its author, so choose again without it.
              available = available.filter((q) => q !== custom);
              continue;
            }
            transaction.update(customRef, { usedOn: date });
          }
          transaction.set(dayRef, choice);
          return;
        }
      });
    },

    async submitAnswer(date, uid, answer, guess) {
      requireConnection();
      const id = answerId(date, uid);
      await runTransaction(db, async (transaction) => {
        const ref = doc(db, 'answers', id);
        const existing = await transaction.get(ref);
        if (existing.exists()) {
          transaction.update(ref, {
            answer,
            guess: guess ?? deleteField(),
            updatedAt: serverTimestamp(),
          });
          return;
        }
        transaction.set(ref, {
          date,
          uid,
          answer,
          ...(guess === undefined ? {} : { guess }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        transaction.set(doc(db, 'status', id), { date, uid, state: 'answered' });
      });
    },

    async skipDay(date, uid) {
      requireConnection();
      const ref = doc(db, 'status', answerId(date, uid));
      await runTransaction(db, async (transaction) => {
        await transaction.get(ref);
        transaction.set(ref, { date, uid, state: 'skipped' });
      });
    },

    async saveReaction(date, uid, change) {
      requireConnection();
      const ref = doc(db, 'reactions', answerId(date, uid));
      await runTransaction(db, async (transaction) => {
        const existing = (await transaction.get(ref)).data() as Reaction | undefined;
        const { emoji, comment, judgement } = { ...existing, ...change };
        transaction.set(ref, {
          date,
          uid,
          ...(emoji && { emoji }),
          ...(comment && { comment }),
          ...(judgement && { judgement }),
          updatedAt: serverTimestamp(),
        });
      });
    },

    async setStar(uid, date, starred) {
      requireConnection();
      const ref = doc(db, 'stars', uid, 'items', date);
      await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(ref);
        if (!starred) transaction.delete(ref);
        else if (!existing.exists()) transaction.set(ref, { date, createdAt: serverTimestamp() });
      });
    },

    async loadDays(from, to) {
      const today = londonDate();
      await ifOnline(() =>
        Promise.all([
          syncDays(from),
          to >= today &&
            getDocFromCache(doc(days, today)).catch(() => getDocFromServer(doc(days, today))),
        ]),
      );
      const found = await getDocsFromCache(
        query(days, where(documentId(), '>=', from), where(documentId(), '<=', to)),
      );
      return found.docs.map((d) => toDay(d.id, d.data()));
    },

    async loadStatuses(dates, uids) {
      const [first, last] = [dates[0], dates.at(-1)];
      if (!first || !last) return [];
      const known = new Map<string, Status>();
      const add = (docs: { id: string; data: () => DocumentData }[]) =>
        docs.forEach((d) => known.set(d.id, d.data() as Status));

      add((await getDocsFromCache(query(statuses, where('date', '>=', first), where('date', '<=', last)))).docs);
      // An answer cannot be taken back, so "answered" never needs checking again.
      const unsure = dates
        .flatMap((date) => uids.map((uid) => answerId(date, uid)))
        .filter((id) => known.get(id)?.state !== 'answered');
      await ifOnline(() =>
        Promise.all(
          chunk(unsure, MAX_IDS).map(async (ids) =>
            add((await getDocsFromServer(query(statuses, where(documentId(), 'in', ids)))).docs),
          ),
        ),
      );
      return [...known.values()];
    },

    async loadStars(uid) {
      return (await getDocs(collection(db, 'stars', uid, 'items'))).docs.map((d) => d.id);
    },
  };
}
