import { createContext, useContext } from 'react';
import type { Couple } from '../lib/types.ts';
import type { Backend } from './backend.ts';

/** What every screen knows once someone has signed in. */
export interface Session {
  backend: Backend;
  couple: Couple;
  /** "a" or "b" */
  me: string;
  partner: string;
  myName: string;
  partnerName: string;
  /** What pages want to find as they left it. Lasts until the app is closed. */
  memory: Map<string, unknown>;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs a signed-in member');
  return session;
}
