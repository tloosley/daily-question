import { useState, type FormEvent } from 'react';
import { PlainPage } from '../components/Page.tsx';
import { Button, inputClass, Notice } from '../components/ui.tsx';
import { isSameName } from '../lib/couple.ts';
import type { Couple } from '../lib/types.ts';

export function SignIn({ couple, onSignIn }: { couple: Couple; onSignIn: (uid: string) => void }) {
  const [name, setName] = useState('');
  const [unknown, setUnknown] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const uid = couple.members.find((member) => isSameName(couple.names[member]!, name));
    if (uid) onSignIn(uid);
    else setUnknown(true);
  }

  return (
    <PlainPage title="Daily Question">
      <p className="text-muted">
        One question a day, for two people. If you are not one of them, this will be very dull.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="username" className="font-semibold">
            Username
          </label>
          <input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setUnknown(false);
            }}
            className={`${inputClass} mt-1`}
          />
        </div>
        {unknown && (
          <Notice urgent>That is not one of the two usernames. Check the spelling.</Notice>
        )}
        <Button type="submit" look="primary" className="w-full">
          Sign in
        </Button>
      </form>
    </PlainPage>
  );
}
