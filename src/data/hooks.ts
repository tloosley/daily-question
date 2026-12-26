import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { answerId } from '../lib/answers.ts';
import { londonDate } from '../lib/dates.ts';
import { draftKey, readLocal, removeLocal, writeLocal } from '../lib/storage.ts';
import type { Answer, Day, Reaction, Status } from '../lib/types.ts';
import type { Documents } from './backend.ts';
import { useSession } from './session.ts';

/** State that survives moving to another page and back. */
export function useRemembered<T>(key: string, initial: T): [T, (next: T) => void] {
  const { memory } = useSession();
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial));
  const update = useCallback(
    (next: T) => {
      memory.set(key, next);
      setValue(next);
    },
    [memory, key],
  );
  return [value, update];
}

function onReturn(callback: () => void) {
  document.addEventListener('visibilitychange', callback);
  window.addEventListener('focus', callback);
  return () => {
    document.removeEventListener('visibilitychange', callback);
    window.removeEventListener('focus', callback);
  };
}

function subscribeToClock(callback: () => void) {
  const timer = window.setInterval(callback, 10_000);
  const stop = onReturn(callback);
  return () => {
    window.clearInterval(timer);
    stop();
  };
}

/** Today's date in London. Changes at midnight there, even if the app is left open. */
export const useToday = () => useSyncExternalStore(subscribeToClock, () => londonDate());

function subscribeToConnection(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

export const useOnline = () => useSyncExternalStore(subscribeToConnection, () => navigator.onLine);

interface Loaded<T> {
  /** Undefined until it is known, null if there is no such document. */
  value?: T | null;
  /** The device is offline and has no copy. */
  missing?: boolean;
  error?: unknown;
}

/** Reads one document. Pass null as the ID to wait. */
export function useDocument<K extends keyof Documents>(
  collection: K,
  id: string | null,
  live: boolean,
  version = 0,
): Loaded<Documents[K]> {
  const { backend } = useSession();
  const [state, setState] = useState<Loaded<Documents[K]>>({});
  useEffect(() => {
    if (!id) return;
    return backend.observe(
      collection,
      id,
      live,
      (value) => setState((old) => (value === undefined ? { ...old, missing: true } : { value })),
      (error) => setState((old) => ({ ...old, error })),
    );
  }, [backend, collection, id, live, version]);
  return state;
}

export interface DayView {
  day?: Day | null;
  myStatus?: Status | null;
  theirStatus?: Status | null;
  mine?: Answer | null;
  theirs?: Answer | null;
  myReaction?: Reaction | null;
  theirReaction?: Reaction | null;
  /** Offline, with no copy of something this day needs. */
  missing: boolean;
  error: unknown;
  /** Reads everything again. */
  refresh: () => void;
}

/**
 * One day as this member may see it. Their partner's answer is not even asked for until their own
 * exists. Listens for changes if `live`, which is only used for today.
 *
 * Remount when the date changes, by giving the component that uses this a key.
 */
export function useDay(date: string, live: boolean): DayView {
  const { me, partner } = useSession();
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const mineId = answerId(date, me);
  const theirsId = answerId(date, partner);
  const day = useDocument('days', date, live, version);
  const myStatus = useDocument('status', mineId, live, version);
  const theirStatus = useDocument('status', theirsId, live, version);
  const mine = useDocument('answers', mineId, live, version);

  const canReveal = Boolean(mine.value) && theirStatus.value?.state === 'answered';
  const theirs = useDocument('answers', canReveal ? theirsId : null, live, version);

  const revealed = Boolean(mine.value && theirs.value);
  const myReaction = useDocument('reactions', revealed ? mineId : null, live, version);
  const theirReaction = useDocument('reactions', revealed ? theirsId : null, live, version);

  // Coming back to a past day, or back online, shows anything that has changed since. Today is listening already.
  useEffect(() => {
    if (live) return;
    const stop = onReturn(() => {
      if (document.visibilityState === 'visible') refresh();
    });
    window.addEventListener('online', refresh);
    return () => {
      stop();
      window.removeEventListener('online', refresh);
    };
  }, [live, refresh]);

  const all = [day, myStatus, theirStatus, mine, theirs, myReaction, theirReaction];
  return {
    day: day.value,
    myStatus: myStatus.value,
    theirStatus: theirStatus.value,
    mine: mine.value,
    theirs: theirs.value,
    myReaction: myReaction.value,
    theirReaction: theirReaction.value,
    missing: all.some((d) => d.missing && d.value === undefined),
    error: all.find((d) => d.error)?.error,
    refresh,
  };
}

/** State that is kept on this device until `clear` is called, so that typing is never lost. */
export function useDraft<T>(name: string, initial: T) {
  const { me } = useSession();
  const key = draftKey(me, name);
  const [value, setValue] = useState<T>(() => readLocal<T>(key) ?? initial);
  const update = useCallback(
    (next: T) => {
      setValue(next);
      writeLocal(key, next);
    },
    [key],
  );
  const clear = useCallback(
    (next: T) => {
      setValue(next);
      removeLocal(key);
    },
    [key],
  );
  return { value, update, clear };
}

/** Runs one save at a time, and remembers how it went. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const save = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(caught);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, save };
}

/** The days this person has starred. Nobody else can see them. */
export function useStars() {
  const { backend, me } = useSession();
  const [dates, setDates] = useRemembered<string[] | null>('stars', null);
  const known = dates !== null;
  useEffect(() => {
    if (known) return;
    let active = true;
    backend.loadStars(me).then(
      (loaded) => active && setDates(loaded),
      () => undefined, // Stars are a nicety. The page works without them.
    );
    return () => {
      active = false;
    };
  }, [backend, me, known, setDates]);

  const setStar = useCallback(
    async (date: string, starred: boolean) => {
      await backend.setStar(me, date, starred);
      const others = (dates ?? []).filter((d) => d !== date);
      setDates(starred ? [...others, date] : others);
    },
    [backend, me, dates, setDates],
  );
  return { dates, setStar };
}
