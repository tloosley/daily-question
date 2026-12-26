import { useState, type FormEvent } from 'react';
import { PlainPage } from '../components/Page.tsx';
import { Button, ErrorNotice, inputClass, Notice } from '../components/ui.tsx';
import type { Backend } from '../data/backend.ts';
import { useSave } from '../data/hooks.ts';
import { errorCode } from '../lib/errors.ts';

export function SignIn({ backend }: { backend: Backend }) {
  const [mode, setMode] = useState<'sign-in' | 'reset'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, save } = useSave();
  const resetting = mode === 'reset';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!resetting) {
      await save(() => backend.signIn(email.trim(), password));
      return;
    }
    const ok = await save(async () => {
      try {
        await backend.sendPasswordReset(email.trim());
      } catch (caught) {
        // Saying "no such account" would tell a stranger who has one.
        if (errorCode(caught) !== 'auth/user-not-found') throw caught;
      }
    });
    setSent(ok);
  }

  return (
    <PlainPage title={resetting ? 'Reset your password' : 'Daily Question'}>
      <p className="text-muted">
        {resetting
          ? 'You will get an email with a link to choose a new one.'
          : 'One question a day, for two people. If you are not one of them, this will be very dull.'}
      </p>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div>
          <label htmlFor="email" className="font-semibold">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={`${inputClass} mt-1`}
          />
        </div>
        {!resetting && (
          <div>
            <label htmlFor="password" className="font-semibold">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${inputClass} mt-1`}
            />
          </div>
        )}
        <ErrorNotice error={error} />
        {sent && resetting && (
          <Notice>
            If that address has an account, a link is on its way. Check your spam folder too.
          </Notice>
        )}
        <Button type="submit" look="primary" className="w-full" disabled={busy}>
          {busy ? 'One moment…' : resetting ? 'Send the link' : 'Sign in'}
        </Button>
      </form>
      <Button
        look="quiet"
        className="self-center"
        onClick={() => {
          setMode(resetting ? 'sign-in' : 'reset');
          setSent(false);
        }}
      >
        {resetting ? 'Back to sign in' : 'Forgot password'}
      </Button>
    </PlainPage>
  );
}
