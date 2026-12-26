import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button, ErrorNotice, inputClass, Loading, Notice, Panel } from '../components/ui.tsx';
import { loadArchive } from '../data/archive.ts';
import { useOnline, useRemembered, useToday } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { displayAnswer } from '../lib/answers.ts';
import { formatDate, monthsBefore } from '../lib/dates.ts';
import { ALL_CATEGORIES, categoryEmoji, questionInFull } from '../lib/questions.ts';
import {
  guessRecord,
  matches,
  revealedDays,
  streak,
  type Archive,
  type GuessRecord,
  type RevealedDay,
} from '../lib/stats.ts';

export function AboutUs() {
  const session = useSession();
  const { couple, me, partner, partnerName } = session;
  const today = useToday();
  const online = useOnline();
  const [archive, setArchive] = useRemembered<Archive | null>('about:archive', null);
  const [search, setSearch] = useRemembered('about:search', '');
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState('');

  useEffect(() => {
    let active = true;
    // Only a phone that is new to a long history takes long enough for this to be seen.
    const report = (done: number, total: number) =>
      active && done > 0 && setProgress(`${done} of ${total} days`);
    loadArchive(session, today, report).then(
      (loaded) => {
        if (!active) return;
        setArchive(loaded);
        setError(null);
      },
      (caught: unknown) => active && setError(caught),
    );
    return () => {
      active = false;
    };
  }, [session, today, online, attempt, setArchive]);

  const revealed = useMemo(() => (archive ? revealedDays(archive, couple) : []), [archive, couple]);

  const retry = (
    <ErrorNotice error={error}>
      <Button look="quiet" onClick={() => setAttempt((n) => n + 1)}>
        Try again
      </Button>
    </ErrorNotice>
  );

  if (!archive) {
    return (
      <>
        <h1 className="text-3xl">About us</h1>
        {error ? (
          retry
        ) : (
          <>
            <Loading label="Gathering everything you have learned" />
            <p className="min-h-6 text-center text-muted">{progress && `Fetching ${progress}`}</p>
          </>
        )}
      </>
    );
  }

  const { matched, outOf } = matches(revealed, couple);
  const run = streak(archive.statuses, couple, today);
  const onThisDay = [
    { label: 'One month ago', date: monthsBefore(today, 1) },
    { label: 'One year ago', date: monthsBefore(today, 12) },
  ].flatMap(({ label, date }) => {
    const found = revealed.find((r) => r.day.date === date);
    return found ? { label, found } : [];
  });

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const textOf = ({ day, answers }: RevealedDay) =>
    [
      questionInFull(day, partnerName),
      ...couple.members.map((uid) => displayAnswer(day.type, answers[uid]!.answer, couple)),
    ]
      .join(' ')
      .toLowerCase();
  const found = words.length
    ? revealed.filter((r) => words.every((word) => textOf(r).includes(word))).reverse()
    : null;

  return (
    <>
      <h1 className="text-3xl">About us</h1>
      {!online && <Notice>You are offline. This is what has been saved on this device.</Notice>}
      {retry}

      <Panel>
        <h2 className="sr-only">The numbers</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
          <Stat label="Days you both answered" value={revealed.length} />
          <Stat label="Streak" value={run} note={run === 1 ? 'day in a row' : 'days in a row'} />
          <Stat
            label="Matching answers"
            value={matched}
            note={outOf ? `out of ${outOf} that could` : 'nothing to compare yet'}
          />
        </dl>
        <h3 className="mt-6 text-lg">Who knows whom?</h3>
        <div className="mt-2 space-y-4">
          <Guesses name="You" record={guessRecord(revealed, me, partner)} />
          <Guesses name={partnerName} record={guessRecord(revealed, partner, me)} />
        </div>
      </Panel>

      {onThisDay.length > 0 && (
        <Panel>
          <h2 className="text-xl">On this day</h2>
          {onThisDay.map(({ label, found: past }) => (
            <div key={label} className="mt-3">
              <h3 className="text-sm text-muted">{label}</h3>
              <Entry entry={past} />
            </div>
          ))}
        </Panel>
      )}

      <section className="space-y-4" aria-labelledby="learned">
        <h2 id="learned" className="text-xl">
          What you have learned
        </h2>
        {revealed.length === 0 ? (
          <p className="text-muted">
            Nothing yet. Once you have both answered a question, it will be kept here.
          </p>
        ) : (
          <>
            <div>
              <label htmlFor="search" className="sr-only">
                Search questions and answers
              </label>
              <input
                id="search"
                type="search"
                placeholder="Search questions and answers"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className={inputClass}
              />
            </div>
            {found ? (
              <>
                <p role="status" className="text-muted">
                  {found.length === 0
                    ? 'Nothing found. Perhaps ask them.'
                    : `${found.length} found`}
                </p>
                {found.length > 0 && <Entries entries={found} />}
              </>
            ) : (
              ALL_CATEGORIES.map(({ code, name }) => {
                const entries = revealed.filter((r) => r.day.category === code).reverse();
                if (entries.length === 0) return null;
                return (
                  <details
                    key={code}
                    className="rounded-3xl border border-hairline bg-surface px-5"
                  >
                    <summary className="flex min-h-14 list-none items-center gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="text-xl" aria-hidden="true">
                        {categoryEmoji(code)}
                      </span>
                      <span className="grow">{name}</span>
                      <span className="text-muted">{entries.length}</span>
                    </summary>
                    <Entries entries={entries} inside />
                  </details>
                );
              })
            )}
          </>
        )}
      </section>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-muted">{label}</dt>
      <dd>
        <span className="font-round text-3xl font-bold">{value}</span>
        {note && <span className="block text-sm text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function Guesses({ name, record }: { name: string; record: GuessRecord }) {
  return (
    <div>
      <p className="flex justify-between gap-3">
        <span className="min-w-0 font-medium wrap-anywhere">{name}</span>
        <span>{record.accuracy === null ? 'No guesses scored yet' : `${record.accuracy}%`}</span>
      </p>
      {record.accuracy !== null && (
        <>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-sunk" aria-hidden="true">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${record.accuracy}%` }}
            />
          </div>
          <p className="mt-1 text-sm text-muted">
            {record['spot-on']} spot on, {record.close} close, {record['not-quite']} not quite
          </p>
        </>
      )}
    </div>
  );
}

function Entries({ entries, inside = false }: { entries: RevealedDay[]; inside?: boolean }) {
  return (
    <ul
      className={`divide-y divide-hairline ${inside ? 'border-t border-hairline' : 'rounded-3xl border border-hairline bg-surface px-5'}`}
    >
      {entries.map((entry) => (
        <li key={entry.day.date} className="py-4">
          <Entry entry={entry} />
        </li>
      ))}
    </ul>
  );
}

function Entry({ entry: { day, answers } }: { entry: RevealedDay }) {
  const { couple, me, partner, partnerName } = useSession();
  const rows = [
    { name: partnerName, answer: answers[partner]! },
    { name: 'You', answer: answers[me]! },
  ];
  return (
    <>
      <Link to={`/day/${day.date}`} className="block py-1 font-medium wrap-anywhere">
        {questionInFull(day, partnerName)}
        <span className="block text-sm font-normal text-muted">
          {formatDate(day.date, 'short')}
        </span>
      </Link>
      <dl className="mt-1 space-y-1">
        {rows.map(({ name, answer }) => (
          <div key={name}>
            <dt className="inline font-semibold text-accent">{name}: </dt>
            <dd className="inline whitespace-pre-wrap wrap-anywhere">
              {displayAnswer(day.type, answer.answer, couple)}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
