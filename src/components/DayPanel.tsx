import { useEffect, useState } from 'react';
import { useDay, useStars } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { teaseMessage, waitingMessage } from '../lib/messages.ts';
import { fillPartner } from '../lib/questions.ts';
import { readLocal, writeLocal } from '../lib/storage.ts';
import { AnswerForm } from './AnswerForm.tsx';
import { QuestionCard } from './QuestionCard.tsx';
import { Judge, Reactions, StarButton } from './Reactions.tsx';
import { AnswerText, Reveal } from './Reveal.tsx';
import { Button, ErrorNotice, FocusHeading, Loading, Notice, Panel } from './ui.tsx';

/** The question for one day and everything that can be done with it. Give it a key of the date. */
export function DayPanel({ date, live }: { date: string; live: boolean }) {
  const { backend, me, partnerName } = useSession();
  const view = useDay(date, live);
  const { day, theirs, myStatus, theirStatus, refresh } = view;
  // Offline, a device cannot be sure that there is no answer. If it has not heard of one, let the
  // person get on with a draft. Nothing can be submitted until they are back online anyway.
  const presumeUnanswered = view.missing && myStatus?.state !== 'answered';
  const mine = view.mine === undefined && presumeUnanswered ? null : view.mine;
  const stars = useStars();
  const [editing, setEditing] = useState(false);
  const [reopened, setReopened] = useState(false);
  /** True once this person has done something here, after which focus follows the result. */
  const [acted, setActed] = useState(false);

  const revealed = Boolean(day && mine && theirs);
  // The card turns over the first time a reveal is seen, not every time the page is opened.
  const [seen] = useState(() => readLocal<string>('seen') === date || !live);
  useEffect(() => {
    if (revealed && live) writeLocal('seen', date);
  }, [revealed, live, date]);

  if (day === null) {
    return <Notice>There was no question this day, because neither of you opened the app.</Notice>;
  }
  if (!day || mine === undefined || (theirStatus === undefined && !view.missing)) {
    if (view.error) {
      return (
        <ErrorNotice error={view.error}>
          <Button look="quiet" onClick={refresh}>
            Try again
          </Button>
        </ErrorNotice>
      );
    }
    if (view.missing) {
      return (
        <>
          {day && <QuestionCard day={day} partnerName={partnerName} />}
          <Notice>
            <p>You are offline, and this day has not been saved on this device yet.</p>
            <Button look="quiet" onClick={refresh}>
              Try again
            </Button>
          </Notice>
        </>
      );
    }
    return <Loading label="Loading the question" />;
  }

  const theyAnswered = theirStatus?.state === 'answered';
  const theySkipped = theirStatus?.state === 'skipped';
  const skipped = !mine && myStatus?.state === 'skipped' && !reopened;

  function reacted() {
    if (!live) refresh();
  }

  function done() {
    setEditing(false);
    setActed(true);
    if (!live) refresh();
  }

  return (
    <>
      <QuestionCard day={day} partnerName={partnerName} showOptions={Boolean(mine) || skipped} />

      {!mine && (
        <div role="status" className="text-center">
          <p className="font-semibold">
            {theirStatus === undefined
              ? `You are offline, so there is no telling whether ${partnerName} has answered`
              : theyAnswered
                ? `${partnerName} has answered`
                : theySkipped
                  ? `${partnerName} skipped this one`
                  : `${partnerName} has not answered yet`}
          </p>
          {theyAnswered && <p className="text-muted">{teaseMessage(date)}</p>}
        </div>
      )}

      {!mine && skipped && (
        <Panel className="space-y-3 text-center">
          <FocusHeading active={acted}>Skipped. No hard feelings.</FocusHeading>
          <p>You can come back to it whenever you like.</p>
          <Button onClick={() => setReopened(true)}>Answer it after all</Button>
        </Panel>
      )}

      {!mine && !skipped && (
        <Panel>
          <AnswerForm
            day={day}
            onSaved={done}
            onSkip={
              myStatus?.state === 'skipped'
                ? undefined
                : async () => {
                    await backend.skipDay(date, me);
                    done();
                  }
            }
          />
        </Panel>
      )}

      {mine && !theirs && (
        <>
          <div role="status" className="text-center">
            <FocusHeading active={acted}>
              {theyAnswered
                ? view.missing
                  ? `${partnerName} has answered`
                  : 'Turning the card over…'
                : theySkipped
                  ? `${partnerName} skipped this one`
                  : `Waiting for ${partnerName}`}
            </FocusHeading>
            {theyAnswered && view.missing && (
              <p className="mt-1 text-muted">
                You are offline. The card will turn over when you are not.
              </p>
            )}
            {!theyAnswered && (
              <p className="mt-1 text-muted">
                {theySkipped
                  ? 'If they change their mind, both answers will appear here.'
                  : fillPartner(waitingMessage(date), partnerName)}
              </p>
            )}
          </div>
          <Panel>
            {editing ? (
              <AnswerForm
                day={day}
                existing={mine}
                onSaved={done}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <>
                <h3 className="text-sm text-muted">Your answer</h3>
                <AnswerText day={day} answer={mine} />
                {!theyAnswered && (
                  <Button className="mt-4" onClick={() => setEditing(true)}>
                    Change my answer
                  </Button>
                )}
              </>
            )}
          </Panel>
          <ErrorNotice error={view.error}>
            <Button look="quiet" onClick={refresh}>
              Try again
            </Button>
          </ErrorNotice>
        </>
      )}

      {mine && theirs && (
        <>
          <FocusHeading active={acted}>
            <span className="sr-only">Both answers</span>
          </FocusHeading>
          <Reveal
            day={day}
            mine={mine}
            theirs={theirs}
            myReaction={view.myReaction}
            theirReaction={view.theirReaction}
            flip={!seen || acted}
            judge={
              day.type === 'text' && theirs.guess !== undefined ? (
                <Judge date={date} current={view.myReaction} onSaved={reacted} />
              ) : undefined
            }
          />
          <Reactions
            date={date}
            current={view.myReaction}
            theirs={view.theirReaction}
            onSaved={reacted}
          />
          <StarButton date={date} stars={stars} />
        </>
      )}
    </>
  );
}
