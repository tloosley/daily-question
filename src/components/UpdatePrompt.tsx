import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui.tsx';

const HOUR = 60 * 60 * 1000;

/** Offers a new version when there is one. Drafts are saved as they are typed, so none are lost. */
export function UpdatePrompt() {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_, registration) {
      if (!registration) return;
      // An app on the Home Screen can stay open for days, so it has to look for itself.
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - checked < HOUR) return;
        checked = Date.now();
        registration.update().catch(() => undefined);
      });
    },
  });
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-20 px-4"
    >
      {ready && (
        <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-3 pl-5 shadow-lg">
          <p>A new version is ready.</p>
          <Button look="primary" onClick={() => void updateServiceWorker(true)}>
            Refresh to update
          </Button>
        </div>
      )}
    </div>
  );
}
