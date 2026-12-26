import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { App } from '../src/App.tsx';
import { writeMe } from '../src/lib/storage.ts';
import { fakeBackend, World } from './fake-backend.ts';

export const TODAY = '2026-03-10';

/** Opens the app at noon on TODAY, on the page given, on the device of one person or of nobody yet. */
export async function open(world: World, uid: string | null, page = '/') {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) });
  window.location.hash = `#${page}`;
  if (uid) writeMe(uid);
  const view = render(<App backend={fakeBackend(world)} />);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return { ...view, user: userEvent.setup() };
}

export function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  act(() => void window.dispatchEvent(new Event(online ? 'online' : 'offline')));
}
