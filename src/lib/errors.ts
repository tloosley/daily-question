export class OfflineError extends Error {
  readonly code = 'unavailable';
}

export function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}

export const isOffline = (error: unknown) =>
  ['unavailable', 'auth/network-request-failed'].includes(errorCode(error));

export const isRefused = (error: unknown) => errorCode(error) === 'permission-denied';

/** What went wrong, in words, with what to do about it. */
export function describeError(error: unknown): string {
  switch (errorCode(error)) {
    case 'unavailable':
    case 'auth/network-request-failed':
      return 'There is no connection. Check your signal or Wi-Fi, then try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password do not match. Try again, or reset your password.';
    case 'auth/invalid-email':
      return 'That does not look like an email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes, or reset your password.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase.';
    case 'permission-denied':
      return 'The database refused that. Try refreshing the app.';
    case 'resource-exhausted':
      return 'Today’s free Firebase allowance has run out. It resets overnight.';
    default:
      return 'Something went wrong. Try again in a moment.';
  }
}
