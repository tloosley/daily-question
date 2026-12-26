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

const ME = 'me';

/** Which of the two people is using this device. There are no passwords, so this is all there is. */
export const readMe = () => readLocal<string>(ME);
export const writeMe = (uid: string) => writeLocal(ME, uid);
export const removeMe = () => removeLocal(ME);

/** Calls back when another tab signs in or out. */
export function onMeChanged(callback: () => void): () => void {
  const listener = (event: StorageEvent) => {
    if (event.key === PREFIX + ME) callback();
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}

/** Drafts belong to one person, so that a shared device does not mix them up. */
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
