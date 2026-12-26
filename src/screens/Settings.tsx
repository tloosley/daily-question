import { useState } from 'react';
import { Button, ErrorNotice, Notice, Panel } from '../components/ui.tsx';
import { exportEverything } from '../data/archive.ts';
import { useOnline, useSave, useToday } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { offerFile } from '../lib/download.ts';
import { getTheme, setTheme, type Theme } from '../lib/theme.ts';
import { WriteQuestion } from './WriteQuestion.tsx';

export function Settings() {
  return (
    <>
      <h1 className="text-3xl">Settings</h1>
      <WriteQuestion />
      <Appearance />
      <Export />
      <Install />
      <SignOut />
    </>
  );
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Appearance() {
  const [theme, setChoice] = useState(getTheme);
  return (
    <Panel>
      <fieldset>
        <legend className="font-round text-xl font-bold">Theme</legend>
        <div className="mt-2">
          {THEMES.map(({ value, label }) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="theme"
                className="size-5 accent-accent"
                checked={theme === value}
                onChange={() => {
                  setTheme(value);
                  setChoice(value);
                }}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
    </Panel>
  );
}

function Export() {
  const session = useSession();
  const today = useToday();
  const online = useOnline();
  const { busy, error, save } = useSave();
  const [contents, setContents] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  return (
    <Panel className="space-y-3">
      <h2 className="text-xl">Export</h2>
      <p>
        A copy of everything you are allowed to read, as a JSON file. It is worth doing now and
        then, as there is no other backup.
      </p>
      <ErrorNotice error={error} />
      {!online && (
        <Notice>You are offline. An export needs a connection, so that it is complete.</Notice>
      )}
      {/* Two steps, because phones only allow sharing straight after a tap. */}
      {contents === null ? (
        <Button
          disabled={busy || !online}
          onClick={() =>
            void save(async () => {
              setContents(await exportEverything(session, today));
              setDone(false);
            })
          }
        >
          {busy ? 'Gathering…' : 'Prepare export'}
        </Button>
      ) : (
        <Button
          look="primary"
          onClick={() =>
            void offerFile(`daily-question-${today}.json`, contents).then((kept) => {
              if (!kept) return;
              setContents(null);
              setDone(true);
            })
          }
        >
          Save the file
        </Button>
      )}
      {done && <Notice>Exported. Keep it somewhere private.</Notice>}
    </Panel>
  );
}

function Install() {
  return (
    <Panel className="space-y-3">
      <h2 className="text-xl">Put it on your Home Screen</h2>
      <h3>iPhone</h3>
      <ol className="list-decimal space-y-1 pl-6">
        <li>Open this page in Safari.</li>
        <li>Tap the Share button.</li>
        <li>Choose “Add to Home Screen”, then “Add”.</li>
        <li>Open it from the Home Screen and sign in once more.</li>
      </ol>
      <h3>Android</h3>
      <ol className="list-decimal space-y-1 pl-6">
        <li>Open this page in Chrome.</li>
        <li>Tap the menu with three dots.</li>
        <li>Choose “Add to Home screen”, then “Install”.</li>
      </ol>
    </Panel>
  );
}

function SignOut() {
  const { backend, myName } = useSession();
  const [asking, setAsking] = useState(false);
  const { busy, error, save } = useSave();
  return (
    <Panel className="space-y-3">
      <h2 className="text-xl">This device</h2>
      <p className="wrap-anywhere">Signed in as {myName}.</p>
      {asking ? (
        <div role="alert" className="space-y-3">
          <p>
            This removes saved days and unsent drafts from this device. Answers you have submitted
            are safe.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              look="primary"
              disabled={busy}
              onClick={() => void save(() => backend.signOut())}
            >
              Sign out
            </Button>
            <Button disabled={busy} onClick={() => setAsking(false)}>
              Stay signed in
            </Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setAsking(true)}>Sign out…</Button>
      )}
      <ErrorNotice error={error} />
    </Panel>
  );
}
