export class OfflineError extends Error {
  readonly code = 'unavailable';
}

export function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}

export const isOffline = (error: unknown) => errorCode(error) === 'unavailable';

export const isRefused = (error: unknown) => errorCode(error) === 'permission-denied';

/** What went wrong, in words, with what to do about it. */
export function describeError(error: unknown): string {
  switch (errorCode(error)) {
    case 'unavailable':
      return 'There is no connection. Check your signal or Wi-Fi, then try again.';
    case 'permission-denied':
      return 'The database refused that. Try refreshing the app.';
    case 'resource-exhausted':
      return 'Today’s free Firebase allowance has run out. It resets overnight.';
    default:
      return 'Something went wrong. Try again in a moment.';
  }
}
