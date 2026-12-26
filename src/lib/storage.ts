// Small things kept on this device. Storage can be full or switched off, and nothing here is worth
// crashing for, so every failure is ignored.

const PREFIX = 'dq:';
const DRAFT = 'draft:';

export function readLocal<T>(key: string): T | null {
  try {
    const value = localStorage.getItem(PREFIX + key);
    return value === null ? null : (JSON.parse(value) as T);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignored: see above.
  }
}

export function removeLocal(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Ignored: see above.
  }
}

/** Drafts belong to one account, so that a shared device does not mix them up. */
export const draftKey = (uid: string, name: string) => `${DRAFT}${uid}:${name}`;

export function removeAllDrafts(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX + DRAFT)) localStorage.removeItem(key);
    }
  } catch {
    // Ignored: see above.
  }
}
