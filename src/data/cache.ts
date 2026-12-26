import { readLocal, removeLocal, writeLocal } from '../lib/storage.ts';

/**
 * Notes on what Firestore's cache on this device already holds, so that it is not read again.
 * They only make sense alongside that cache, so the two are always cleared together.
 */
export interface CacheNotes {
  /** Whose data is in the cache. */
  uid: string;
  /** Every question from one date to another is in the cache. */
  days?: { from: string; to: string };
  /** Every reaction changed before this moment is in the cache. Milliseconds since the epoch. */
  reactions?: number;
}

const KEY = 'cache';
const CLEAR = 'clear-cache';

export const readNotes = () => readLocal<CacheNotes>(KEY);
export const writeNotes = (notes: CacheNotes) => writeLocal(KEY, notes);
export const removeNotes = () => removeLocal(KEY);

/** Set when the cache could not be cleared straight away, so that it is cleared on the next start. */
export const isClearDue = () => readLocal<boolean>(CLEAR) === true;
export const setClearDue = (due: boolean) => (due ? writeLocal(CLEAR, true) : removeLocal(CLEAR));
