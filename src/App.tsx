import { useCallback, useEffect, useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { PlainPage } from './components/Page.tsx';
import { Shell } from './components/Shell.tsx';
import { Button, ErrorNotice, Loading, Notice } from './components/ui.tsx';
import type { Backend } from './data/backend.ts';
import { SessionContext, type Session } from './data/session.ts';
import { SetupError } from './lib/couple.ts';
import { isRefused } from './lib/errors.ts';
import { onMeChanged, readMe, writeMe } from './lib/storage.ts';
import type { Couple } from './lib/types.ts';
import { AboutUs } from './screens/AboutUs.tsx';
import { FirstTime } from './screens/FirstTime.tsx';
import { History } from './screens/History.tsx';
import { PastDay } from './screens/PastDay.tsx';
import { Settings } from './screens/Settings.tsx';
import { Setup } from './screens/Setup.tsx';
import { SignIn } from './screens/SignIn.tsx';
import { Today } from './screens/Today.tsx';

/** `backend` is null until src/firebaseConfig.ts has been filled in. */
export function App({ backend }: { backend: Backend | null }) {
  return backend ? <Door backend={backend} /> : <Setup />;
}

function Door({ backend }: { backend: Backend }) {
  const [couple, setCouple] = useState<Couple | null>();
  const [me, setMe] = useState(readMe);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  // Another tab has signed in or out, so start again as whoever it is now.
  useEffect(() => onMeChanged(() => window.location.reload()), []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const cached = await backend.cachedCouple();
      if (active && cached) setCouple(cached);
      try {
        const fresh = await backend.loadCouple();
        if (!active) return;
        // Keeping the same object when nothing has changed avoids starting every screen again.
        setCouple((old) => (JSON.stringify(old) === JSON.stringify(fresh) ? old : fresh));
      } catch (caught) {
        if (active) setError(caught);
      }
    })();
    return () => {
      active = false;
    };
  }, [backend, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  function signIn(uid: string) {
    writeMe(uid);
    setMe(uid);
  }

  if (error instanceof SetupError) {
    return (
      <PlainPage title="Nearly there">
        <p>
          The document <code>config/couple</code> in Firestore needs correcting:
        </p>
        <Notice urgent>
          <p className="wrap-anywhere">{error.message}</p>
        </Notice>
        <Button look="primary" onClick={retry}>
          Check again
        </Button>
      </PlainPage>
    );
  }
  if (couple === undefined) {
    if (!error) return <Loading label="Opening Daily Question" />;
    return (
      <PlainPage title="Could not open">
        <OpeningProblem error={error} />
        <Button look="primary" onClick={retry}>
          Try again
        </Button>
      </PlainPage>
    );
  }

  if (couple === null) {
    return (
      <FirstTime
        backend={backend}
        onDone={(entered, created) => {
          if (!created) return retry(); // Their partner got there first, so ask who this is.
          signIn('a');
          setCouple(entered);
        }}
      />
    );
  }
  if (!me || !couple.members.includes(me)) return <SignIn couple={couple} onSignIn={signIn} />;
  return <Rooms key={me} backend={backend} me={me} couple={couple} />;
}

/** Usually a poor signal, but the first time it is more likely to be a missed step in Firebase. */
function OpeningProblem({ error }: { error: unknown }) {
  if (isRefused(error)) {
    return (
      <Notice urgent>
        <p>
          Firebase is refusing to let the app in. Publish the rules from{' '}
          <code>firestore.rules</code>, as in step 2 of the README.
        </p>
      </Notice>
    );
  }
  return (
    <>
      <ErrorNotice error={error} />
      {navigator.onLine && (
        <p>
          If the app has never worked, check that the Firestore database exists and that{' '}
          <code>src/firebaseConfig.ts</code> is right. The README has the steps.
        </p>
      )}
    </>
  );
}

/** The app itself, for one of the two members. */
function Rooms({ backend, me, couple }: { backend: Backend; me: string; couple: Couple }) {
  const [memory] = useState(() => new Map<string, unknown>());
  const session = useMemo<Session>(() => {
    const [a, b] = couple.members;
    const partner = me === a ? b : a;
    return {
      backend,
      couple,
      me,
      partner,
      myName: couple.names[me]!,
      partnerName: couple.names[partner]!,
      memory,
    };
  }, [backend, me, couple, memory]);
  return (
    <SessionContext value={session}>
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Today />} />
            <Route path="history" element={<History />} />
            <Route path="day/:date" element={<PastDay />} />
            <Route path="about" element={<AboutUs />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </SessionContext>
  );
}
