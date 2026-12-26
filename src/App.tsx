import { useCallback, useEffect, useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { PlainPage } from './components/Page.tsx';
import { Shell } from './components/Shell.tsx';
import { Button, ErrorNotice, Loading, Notice } from './components/ui.tsx';
import type { Account, Backend } from './data/backend.ts';
import { SessionContext, type Session } from './data/session.ts';
import { SetupError } from './lib/couple.ts';
import type { Couple } from './lib/types.ts';
import { AboutUs } from './screens/AboutUs.tsx';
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
  const [account, setAccount] = useState<Account | null>();
  useEffect(() => backend.onAccount(setAccount), [backend]);
  if (account === undefined) return <Loading label="Opening Daily Question" />;
  if (account === null) return <SignIn backend={backend} />;
  return <Member key={account.uid} backend={backend} account={account} />;
}

function Member({ backend, account }: { backend: Backend; account: Account }) {
  const [couple, setCouple] = useState<Couple | null>();
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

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

  if (couple === null) return <NoAccess backend={backend} />;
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
        <ErrorNotice error={error} />
        <Button look="primary" onClick={retry}>
          Try again
        </Button>
      </PlainPage>
    );
  }

  return <Rooms backend={backend} account={account} couple={couple} />;
}

/** The app itself, for one of the two members. */
function Rooms({
  backend,
  account,
  couple,
}: {
  backend: Backend;
  account: Account;
  couple: Couple;
}) {
  const [memory] = useState(() => new Map<string, unknown>());
  const session = useMemo<Session>(() => {
    const [a, b] = couple.members;
    const partner = account.uid === a ? b : a;
    return {
      backend,
      couple,
      me: account.uid,
      partner,
      partnerName: couple.names[partner]!,
      email: account.email,
      memory,
    };
  }, [backend, account, couple, memory]);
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

function NoAccess({ backend }: { backend: Backend }) {
  return (
    <PlainPage title="No access">
      <p>This account is not one of the two people this app is for.</p>
      <Button look="primary" onClick={() => void backend.signOut()}>
        Sign out
      </Button>
    </PlainPage>
  );
}
