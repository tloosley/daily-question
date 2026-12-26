import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button, ErrorNotice, Loading, Notice, Panel } from '../components/ui.tsx';
import { useDocument, useOnline, useRemembered, useStars, useToday } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { answerId } from '../lib/answers.ts';
import { addDays, dateRange, formatDate } from '../lib/dates.ts';
import { ALL_CATEGORIES, categoryEmoji, categoryName, questionInFull } from '../lib/questions.ts';
import type { Day, DayState, Status } from '../lib/types.ts';

const PAGE = 30;
const YOUR_TURN = 3;

interface Filters {
  category: string;
  unanswered: boolean;
  starred: boolean;
}

const NO_FILTERS: Filters = { category: '', unanswered: false, starred: false };
const chip =
  'min-h-11 rounded-full border border-line bg-surface px-4 font-medium aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent';

export function History() {
  const { backend, couple, me, partner, partnerName } = useSession();
  const today = useToday();
  const online = useOnline();
  const stars = useStars();
  const yesterday = addDays(today, -1);
  const { startDate } = couple;

  const [pages, setPages] = useRemembered('history:pages', 1);
  const [filters, setFilters] = useRemembered('history:filters', NO_FILTERS);
  const [days, setDays] = useRemembered<Day[] | null>('history:days', null);
  const [statuses, setStatuses] = useRemembered<Status[] | null>('history:statuses', null);
  const [showAll, setShowAll] = useRemembered('history:all-turns', false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  const oldest = addDays(today, -PAGE * pages);
  const from = oldest > startDate ? oldest : startDate;
  const [loadedFrom, setLoadedFrom] = useRemembered('history:from', today);

  useEffect(() => {
    let active = true;
    Promise.all([
      backend.loadDays(from, yesterday),
      backend.loadStatuses(dateRange(startDate, yesterday), couple.members),
    ]).then(
      ([newDays, newStatuses]) => {
        if (!active) return;
        setDays(newDays);
        setStatuses(newStatuses);
        setLoadedFrom(from);
        setError(null);
      },
      (caught: unknown) => active && setError(caught),
    );
    return () => {
      active = false;
    };
  }, [
    backend,
    couple,
    startDate,
    from,
    yesterday,
    online,
    attempt,
    setDays,
    setStatuses,
    setLoadedFrom,
  ]);

  const states = useMemo(
    () => new Map(statuses?.map((s) => [answerId(s.date, s.uid), s.state])),
    [statuses],
  );
  const stateOf = (date: string, uid: string) => states.get(answerId(date, uid));

  const yourTurn = useMemo(
    () =>
      (statuses ?? [])
        .filter(
          (s) =>
            s.uid === partner &&
            s.state === 'answered' &&
            states.get(answerId(s.date, me)) !== 'answered',
        )
        .map((s) => s.date)
        .sort()
        .reverse(),
    [statuses, states, partner, me],
  );

  const filtering = Boolean(filters.category || filters.unanswered || filters.starred);
  const shown = (days ?? [])
    .filter(
      (day) =>
        (!filters.category || day.category === filters.category) &&
        (!filters.unanswered || stateOf(day.date, me) !== 'answered') &&
        (!filters.starred || stars.dates?.includes(day.date)),
    )
    .reverse();
  const loadingMore = from < loadedFrom && !error;

  if (!days || !statuses) {
    return (
      <>
        <h1 className="text-3xl">History</h1>
        {error ? (
          <ErrorNotice error={error}>
            <Button look="quiet" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
          </ErrorNotice>
        ) : (
          <Loading label="Loading past days" />
        )}
      </>
    );
  }

  return (
    <>
      <h1 className="text-3xl">History</h1>
      {!online && <Notice>You are offline. These are the days saved on this device.</Notice>}

      {yourTurn.length > 0 && (
        <Panel>
          <h2 className="text-xl">Your turn</h2>
          <p className="mt-1 text-muted">
            {partnerName} has answered {yourTurn.length === 1 ? 'this' : 'these'}. You have not.
          </p>
          <ul className="mt-2 divide-y divide-hairline">
            {(showAll ? yourTurn : yourTurn.slice(0, YOUR_TURN)).map((date) => (
              <TurnRow key={date} date={date} />
            ))}
          </ul>
          {!showAll && yourTurn.length > YOUR_TURN && (
            <Button look="quiet" onClick={() => setShowAll(true)}>
              Show all {yourTurn.length}
            </Button>
          )}
        </Panel>
      )}

      <section aria-label="Past days" className="space-y-4">
        <div className="space-y-3">
          <div>
            <label htmlFor="category" className="sr-only">
              Category
            </label>
            <select
              id="category"
              value={filters.category}
              onChange={(event) => setFilters({ ...filters, category: event.target.value })}
              className="min-h-11 w-full rounded-full border border-line bg-surface px-4 text-base"
            >
              <option value="">All categories</option>
              {ALL_CATEGORIES.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={chip}
              aria-pressed={filters.unanswered}
              onClick={() => setFilters({ ...filters, unanswered: !filters.unanswered })}
            >
              Unanswered
            </button>
            <button
              type="button"
              className={chip}
              aria-pressed={filters.starred}
              onClick={() => setFilters({ ...filters, starred: !filters.starred })}
            >
              Starred
            </button>
            {filtering && (
              <Button look="quiet" onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {shown.length > 0 ? (
          <ul className="divide-y divide-hairline rounded-3xl border border-hairline bg-surface px-5">
            {shown.map((day) => (
              <DayRow
                key={day.date}
                day={day}
                note={describe(stateOf(day.date, me), stateOf(day.date, partner), partnerName)}
                starred={stars.dates?.includes(day.date) ?? false}
              />
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-muted">
            {filtering
              ? 'Nothing matches.'
              : today <= startDate
                ? 'Nothing yet. Today is day one. Come back tomorrow, when there is a past.'
                : 'No questions in this stretch.'}
          </p>
        )}

        <ErrorNotice error={error}>
          <Button look="quiet" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </ErrorNotice>

        {from > startDate && (
          <div className="space-y-2 text-center">
            {filtering && (
              <p className="text-sm text-muted">
                Looked back as far as {formatDate(from, 'short')}.
              </p>
            )}
            <Button disabled={loadingMore} onClick={() => setPages(pages + 1)}>
              {loadingMore ? 'Loading…' : 'Show 30 more days'}
            </Button>
          </div>
        )}
      </section>
    </>
  );
}

function describe(mine: DayState | undefined, theirs: DayState | undefined, name: string): string {
  if (mine === 'answered') {
    if (theirs === 'answered') return 'Both answered';
    return theirs === 'skipped' ? `${name} skipped` : `Waiting for ${name}`;
  }
  if (theirs === 'answered') return 'Your turn';
  if (mine === 'skipped') return 'You skipped';
  return theirs === 'skipped' ? `${name} skipped` : 'Not answered';
}

function DayRow({ day, note, starred }: { day: Day; note?: string; starred?: boolean }) {
  const { partnerName } = useSession();
  return (
    <li>
      <Link to={`/day/${day.date}`} className="flex min-h-11 gap-3 py-4">
        <span className="text-xl" role="img" aria-label={categoryName(day.category)}>
          {categoryEmoji(day.category)}
        </span>
        <span className="min-w-0 grow">
          <span className="block font-medium wrap-anywhere">
            {questionInFull(day, partnerName)}
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {formatDate(day.date, 'short')}
            {note && (
              <>
                {' · '}
                <span className={note === 'Your turn' ? 'font-semibold text-accent' : ''}>
                  {note}
                </span>
              </>
            )}
          </span>
        </span>
        {starred && (
          <span className="text-accent" role="img" aria-label="Starred">
            ★
          </span>
        )}
      </Link>
    </li>
  );
}

/** May be older than the days loaded so far, so it looks up its own question. */
function TurnRow({ date }: { date: string }) {
  const { value: day } = useDocument('days', date, false);
  return day ? (
    <DayRow day={day} />
  ) : (
    <li>
      <Link to={`/day/${date}`} className="flex min-h-11 items-center py-4">
        {formatDate(date, 'short')}
      </Link>
    </li>
  );
}
