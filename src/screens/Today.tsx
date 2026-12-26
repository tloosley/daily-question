import { useEffect, useState } from 'react';
import { DayPanel } from '../components/DayPanel.tsx';
import { Button, ErrorNotice, Loading, Notice, Panel } from '../components/ui.tsx';
import { useOnline, useSave, useToday } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { formatDate } from '../lib/dates.ts';
import { isRefused } from '../lib/errors.ts';

export function Today() {
  const { couple } = useSession();
  const today = useToday();
  return (
    <>
      <header>
        <h1 className="text-3xl">Today</h1>
        <p className="text-muted">{formatDate(today)}</p>
      </header>
      {today < couple.startDate ? (
        <Panel>
          <p>The first question arrives on {formatDate(couple.startDate)}. Try to stay calm.</p>
        </Panel>
      ) : (
        <TodaysQuestion key={today} date={today} />
      )}
    </>
  );
}

/** Makes sure today has a question, creating it if this is the first of the two to open the app. */
function TodaysQuestion({ date }: { date: string }) {
  const { backend, couple } = useSession();
  const online = useOnline();
  const [exists, setExists] = useState<boolean | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const { busy, error, save } = useSave();

  useEffect(
    () =>
      backend.observe(
        'days',
        date,
        true,
        (day) => {
          if (day !== undefined) setExists(day !== null);
        },
        setFailure,
      ),
    [backend, date, version],
  );

  useEffect(() => {
    if (exists === false && online) void save(() => backend.createDay(date, couple));
  }, [exists, online, backend, date, couple, save, version]);

  const problem = error ?? failure;
  if (exists) return <DayPanel date={date} live />;
  if (problem && !busy) {
    return (
      <Notice urgent>
        {isRefused(problem) ? (
          <p>
            Today’s question could not be opened. Check that this device sets its date and time
            automatically, then try again.
          </p>
        ) : (
          <ErrorNotice error={problem} />
        )}
        <Button
          look="quiet"
          onClick={() => {
            setFailure(null);
            setVersion((v) => v + 1);
          }}
        >
          Try again
        </Button>
      </Notice>
    );
  }
  if (!online) {
    return (
      <Notice>You are offline. Today’s question will appear when you have a connection.</Notice>
    );
  }
  return <Loading label="Choosing today’s question" />;
}
