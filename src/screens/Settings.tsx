import { useState } from 'react';
import { Button, Panel } from '../components/ui.tsx';
import { useSession } from '../data/session.ts';

function SignOut() {
  const { backend, email } = useSession();
  const [asking, setAsking] = useState(false);
  return (
    <Panel className="space-y-3">
      <h2 className="text-xl">Your account</h2>
      <p className="wrap-anywhere">Signed in as {email}.</p>
      {asking ? (
        <div role="alert" className="space-y-3">
          <p>
            This removes saved days and unsent drafts from this device. Answers you have submitted are
            safe.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button look="primary" onClick={() => void backend.signOut()}>
              Sign out
            </Button>
            <Button onClick={() => setAsking(false)}>Stay signed in</Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setAsking(true)}>Sign out…</Button>
      )}
    </Panel>
  );
}

export function Settings() {
  return (
    <>
      <h1 className="text-3xl">Settings</h1>
      <SignOut />
    </>
  );
}
