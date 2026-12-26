import type { Backend, Documents } from '../src/data/backend.ts';
import { QUESTIONS } from '../src/generated/questions.ts';
import { answerId } from '../src/lib/answers.ts';
import { chooseQuestion } from '../src/lib/select.ts';
import { readMe } from '../src/lib/storage.ts';
import type {
  AnswerValue,
  Couple,
  CustomQuestion,
  Day,
  Reaction,
  ReactionChange,
  Status,
} from '../src/lib/types.ts';

export const A = 'a';
export const B = 'b';
export const START = '2026-01-05';

export const couple: Couple = {
  members: [A, B],
  names: { [A]: 'Alex', [B]: 'Sam' },
  startDate: START,
  anniversary: '09-12',
  birthdays: { [A]: '04-03', [B]: '11-20' },
};

const refused = () => Object.assign(new Error('refused'), { code: 'permission-denied' });
const unavailable = () => Object.assign(new Error('offline'), { code: 'unavailable' });

/**
 * A database in memory. It is stricter than the real one, which cannot tell who is asking: it refuses
 * to hand over a partner's answer too early, so any test fails if the app ever asks for one.
 */
export class World {
  readonly data = new Map<string, unknown>();
  /** Every document that was asked for, as `person collection/id`. */
  readonly reads: string[] = [];
  private readonly listeners = new Set<() => void>();
  /** Null until somebody has set the app up. */
  couple: Couple | null = couple;
  /** Makes opening the app fail with this. */
  failOpening: Error | null = null;
  /** Makes the next save fail with this. */
  failNext: Error | null = null;

  get<K extends keyof Documents>(collection: K, id: string): Documents[K] | null {
    return (this.data.get(`${collection}/${id}`) as Documents[K] | undefined) ?? null;
  }

  set<K extends keyof Documents>(collection: K, id: string, value: Documents[K]) {
    this.data.set(`${collection}/${id}`, value);
    for (const listener of [...this.listeners]) listener();
  }

  listen(listener: () => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  partnerOf = (uid: string) => (uid === A ? B : A);

  addDay(date: string, day: Partial<Day> = {}) {
    this.set('days', date, {
      date,
      questionId: 'FAV-06',
      text: 'What is your favourite smell?',
      type: 'text',
      options: null,
      category: 'FAV',
      depth: 1,
      ...day,
    });
  }

  answer(date: string, uid: string, answer: AnswerValue, guess?: AnswerValue) {
    const id = answerId(date, uid);
    const existing = this.get('answers', id);
    if (existing && this.get('answers', answerId(date, this.partnerOf(uid)))) throw refused();
    const now = Date.now();
    this.set('status', id, { date, uid, state: 'answered' });
    this.set('answers', id, {
      date,
      uid,
      answer,
      ...(guess === undefined ? {} : { guess }),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
  }

  react(date: string, uid: string, change: ReactionChange) {
    const id = answerId(date, uid);
    this.set('reactions', id, { ...this.get('reactions', id), ...change, date, uid });
  }

  /** All the documents in a collection. */
  all<T>(collection: string): T[] {
    return [...this.data]
      .filter(([key]) => key.startsWith(`${collection}/`))
      .map(([, v]) => v as T);
  }

  skip(date: string, uid: string) {
    this.set('status', answerId(date, uid), { date, uid, state: 'skipped' });
  }
}

/** The app's view of a World, on the device of whoever has signed in. */
export function fakeBackend(world: World): Backend {
  const mayRead = (collection: string, id: string) =>
    collection !== 'answers' ||
    id.endsWith(`_${readMe()}`) ||
    world.get('answers', answerId(id.slice(0, 10), readMe() ?? '')) !== null;

  // Saves take a moment, as real ones do.
  const save = async (action: () => void) => {
    await Promise.resolve();
    if (!navigator.onLine) throw unavailable();
    if (world.failNext) {
      const error = world.failNext;
      world.failNext = null;
      throw error;
    }
    action();
  };

  return {
    signOut: () => Promise.resolve(),
    cachedCouple: () => Promise.resolve(null),
    loadCouple: () =>
      world.failOpening ? Promise.reject(world.failOpening) : Promise.resolve(world.couple),
    createCouple: async (entered) => {
      let created = false;
      await save(() => {
        created = world.couple === null;
        world.couple ??= entered;
      });
      return created;
    },

    observe(collection, id, live, onValue, onError) {
      world.reads.push(`${readMe()} ${collection}/${id}`);
      let last: unknown;
      const send = () => {
        if (!mayRead(collection, id)) {
          onError(refused());
          return;
        }
        // As with the real thing, a device cannot be sure that something is missing while offline.
        const value = world.get(collection, id) ?? (navigator.onLine ? null : undefined);
        if (value === last && last !== undefined) return;
        last = value;
        onValue(value);
      };
      let active = true;
      void Promise.resolve().then(() => active && send());
      const stop = live ? world.listen(() => active && send()) : () => undefined;
      return () => {
        active = false;
        stop();
      };
    },

    createDay: (date, now) =>
      save(() => {
        if (world.get('days', date)) return;
        const choice = chooseQuestion({
          date,
          couple: now,
          history: [],
          customs: [],
          bank: QUESTIONS,
        });
        world.set('days', date, { date, ...choice });
      }),
    submitAnswer: (date, who, answer, guess) => save(() => world.answer(date, who, answer, guess)),
    skipDay: (date, who) => save(() => world.skip(date, who)),
    saveReaction: (date, who, change) => save(() => world.react(date, who, change)),
    setStar: (who, date, starred) =>
      save(() => {
        if (starred) world.data.set(`stars/${who}/${date}`, date);
        else world.data.delete(`stars/${who}/${date}`);
      }),
    loadDays: (from, to) =>
      Promise.resolve(
        world
          .all<Day>('days')
          .filter((d) => d.date >= from && d.date <= to)
          .sort((x, y) => (x.date < y.date ? -1 : 1)),
      ),
    loadStatuses: (dates) =>
      Promise.resolve(world.all<Status>('status').filter((s) => dates.includes(s.date))),
    loadStars: (who) => Promise.resolve(world.all<string>(`stars/${who}`)),
    addQuestion: (question) =>
      save(() => {
        const id = `q${world.all('custom').length}`;
        world.data.set(`custom/${id}`, { ...question, id, createdAt: Date.now() });
      }),
    deleteQuestion: (id) => save(() => void world.data.delete(`custom/${id}`)),
    loadQuestions: (author) =>
      Promise.resolve(world.all<CustomQuestion>('custom').filter((q) => q.authorUid === author)),
    loadRevealed: (dates, me, partner) => {
      const ids = dates.flatMap((date) => [answerId(date, me), answerId(date, partner)]);
      if (!ids.every((id) => mayRead('answers', id))) return Promise.reject(refused());
      return Promise.resolve(ids.map((id) => world.get('answers', id)!));
    },
    loadOwn: (dates, who) =>
      Promise.resolve(dates.map((date) => world.get('answers', answerId(date, who))!)),
    loadReactions: () => Promise.resolve(world.all<Reaction>('reactions')),
  };
}
