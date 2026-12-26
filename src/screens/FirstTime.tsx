import { useState, type FormEvent } from 'react';
import { PlainPage } from '../components/Page.tsx';
import { Button, ErrorNotice, inputClass, Notice } from '../components/ui.tsx';
import { useSave } from '../data/hooks.ts';
import type { Backend } from '../data/backend.ts';
import { isSameName, MAX_NAME, monthDay } from '../lib/couple.ts';
import { londonDate } from '../lib/dates.ts';
import type { Couple } from '../lib/types.ts';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const two = (n: number) => String(n).padStart(2, '0');

/** Asks who the two people are. Shown once, to whoever opens the app first. */
export function FirstTime({
  backend,
  onDone,
}: {
  backend: Backend;
  /** `created` is false if the other person finished this first. */
  onDone: (couple: Couple, created: boolean) => void;
}) {
  const [names, setNames] = useState({ a: '', b: '' });
  // Each is MM-DD, with either half missing until it has been chosen.
  const [birthdays, setBirthdays] = useState({ a: '-', b: '-' });
  const [anniversary, setAnniversary] = useState('-');
  const [problem, setProblem] = useState('');
  const { busy, error, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const [a, b] = [names.a.trim(), names.b.trim()];
    if (!a || !b) return setProblem('Fill in both usernames.');
    if (isSameName(a, b)) return setProblem('The two usernames have to be different.');
    if (![birthdays.a, birthdays.b, anniversary].every(monthDay)) {
      return setProblem('Choose a day and a month for all three dates, and check that they exist.');
    }
    setProblem('');
    const couple: Couple = {
      members: ['a', 'b'],
      names: { a, b },
      startDate: londonDate(),
      anniversary,
      birthdays,
    };
    let created = false;
    const ok = await save(async () => {
      created = await backend.createCouple(couple);
    });
    if (ok) onDone(couple, created);
  }

  return (
    <PlainPage title="Welcome">
      <p>
        Tell the app who you both are. You only do this once, and your partner does not need to do
        it at all.
      </p>
      <form onSubmit={(event) => void submit(event)} className="space-y-5" noValidate>
        <Name
          id="name-a"
          label="Your username"
          value={names.a}
          onChange={(a) => setNames({ ...names, a })}
        />
        <MonthDay
          legend="Your birthday"
          value={birthdays.a}
          onChange={(a) => setBirthdays({ ...birthdays, a })}
        />
        <Name
          id="name-b"
          label="Your partner’s username"
          value={names.b}
          onChange={(b) => setNames({ ...names, b })}
        />
        <MonthDay
          legend="Your partner’s birthday"
          value={birthdays.b}
          onChange={(b) => setBirthdays({ ...birthdays, b })}
        />
        <MonthDay legend="Your anniversary" value={anniversary} onChange={setAnniversary} />
        <p className="text-sm text-muted">
          First names make good usernames, because the app also uses them in questions. There are no
          passwords, so anyone who finds this address could look inside.
        </p>
        {problem && <Notice urgent>{problem}</Notice>}
        <ErrorNotice error={error} />
        <Button type="submit" look="primary" className="w-full" disabled={busy}>
          {busy ? 'One moment…' : 'Start'}
        </Button>
      </form>
    </PlainPage>
  );
}

function Name({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        id={id}
        maxLength={MAX_NAME}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} mt-1`}
      />
    </div>
  );
}

function MonthDay({
  legend,
  value,
  onChange,
}: {
  legend: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [month = '', day = ''] = value.split('-');
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-1 grid grid-cols-[2fr_3fr] gap-3">
        <select
          aria-label="Day"
          value={day}
          onChange={(event) => onChange(`${month}-${event.target.value}`)}
          className={inputClass}
        >
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => (
            <option key={i} value={two(i + 1)}>
              {i + 1}
            </option>
          ))}
        </select>
        <select
          aria-label="Month"
          value={month}
          onChange={(event) => onChange(`${event.target.value}-${day}`)}
          className={inputClass}
        >
          <option value="">Month</option>
          {MONTHS.map((name, i) => (
            <option key={name} value={two(i + 1)}>
              {name}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}
