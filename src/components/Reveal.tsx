import type { ReactNode } from 'react';
import { useSession } from '../data/session.ts';
import { displayAnswer, guessResult, isMatch, JUDGEMENTS } from '../lib/answers.ts';
import { matchMessage } from '../lib/messages.ts';
import { fillPartner } from '../lib/questions.ts';
import type { Answer, Day, Judgement, Reaction } from '../lib/types.ts';

const label = (judgement: Judgement) => JUDGEMENTS.find((j) => j.value === judgement)!.label;

function AnswerCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl border border-hairline bg-surface p-5">
      <h3 className="text-sm text-muted">{title}</h3>
      {children}
    </div>
  );
}

export function AnswerText({ day, answer }: { day: Day; answer: Answer }) {
  const { couple } = useSession();
  return (
    <p
      className={`mt-1 whitespace-pre-wrap wrap-anywhere ${day.type === 'text' ? 'text-lg' : 'font-round text-2xl font-bold'}`}
    >
      {displayAnswer(day.type, answer.answer, couple)}
    </p>
  );
}

function Guess({
  intro,
  day,
  guess,
  verdict,
  children,
}: {
  intro: string;
  day: Day;
  guess: Answer;
  verdict?: string;
  children?: ReactNode;
}) {
  const { couple } = useSession();
  if (guess.guess === undefined) return null;
  return (
    <div className="mt-4 border-t border-hairline pt-3">
      <p className="text-sm text-muted">{intro}</p>
      <p className="whitespace-pre-wrap wrap-anywhere">
        {displayAnswer(day.type, guess.guess, couple)}
      </p>
      {verdict && <p className="mt-1 font-semibold text-accent">{verdict}</p>}
      {children}
    </div>
  );
}

/** Both answers, side by side at last. */
export function Reveal({
  day,
  mine,
  theirs,
  myReaction,
  theirReaction,
  flip,
  judge,
}: {
  day: Day;
  mine: Answer;
  theirs: Answer;
  myReaction?: Reaction | null;
  theirReaction?: Reaction | null;
  /** Turn the partner's card over, rather than showing it face up from the start. */
  flip: boolean;
  /** Buttons for judging the partner's guess, if it was in words. */
  judge?: ReactNode;
}) {
  const { couple, me, partnerName } = useSession();
  const match = isMatch(day.type, mine.answer, theirs.answer);
  const myResult = guessResult(day.type, mine, theirs, theirReaction);
  const theirResult = guessResult(day.type, theirs, mine, myReaction);

  const theirCard = (
    <AnswerCard title={partnerName}>
      {day.text.includes('{partner}') && (
        <p className="mt-1 text-sm text-muted">
          {partnerName} was asked: “{fillPartner(day.text, couple.names[me] ?? '')}”
        </p>
      )}
      <AnswerText day={day} answer={theirs} />
      <Guess
        intro="You guessed"
        day={day}
        guess={mine}
        verdict={myResult ? label(myResult) : `${partnerName} has not judged this yet`}
      />
    </AnswerCard>
  );

  return (
    <div className="space-y-4">
      {match !== null && (
        <p className="text-center font-round text-xl font-bold">
          {matchMessage(day.date, match, mine.answer === theirs.answer)}
        </p>
      )}
      {flip ? (
        <div className="flip">
          <div className="flip-inner">
            {theirCard}
            <div className="card-back rounded-3xl" aria-hidden="true" />
          </div>
        </div>
      ) : (
        theirCard
      )}
      <AnswerCard title="You">
        <AnswerText day={day} answer={mine} />
        <Guess
          intro={`${partnerName} guessed`}
          day={day}
          guess={theirs}
          verdict={!judge && theirResult ? label(theirResult) : undefined}
        >
          {judge}
        </Guess>
      </AnswerCard>
    </div>
  );
}
