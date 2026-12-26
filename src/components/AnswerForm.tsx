import { useState, type FormEvent } from 'react';
import { useDraft, useOnline, useSave } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { isRefused } from '../lib/errors.ts';
import type { Answer, AnswerValue, Day } from '../lib/types.ts';
import { Button, ErrorNotice, Notice } from './ui.tsx';
import { ValueInput } from './ValueInput.tsx';

/** An empty string means that nothing has been entered yet. */
interface Draft {
  answer: AnswerValue;
  guess: AnswerValue;
}

const tidy = (value: AnswerValue) => (typeof value === 'string' ? value.trim() : value);

export function AnswerForm({
  day,
  existing,
  onSaved,
  onSkip,
  onCancel,
}: {
  day: Day;
  /** Set when changing an answer that has already been given. */
  existing?: Answer;
  onSaved: () => void;
  onSkip?: () => Promise<void>;
  onCancel?: () => void;
}) {
  const { backend, me, partnerName } = useSession();
  const online = useOnline();
  const { busy, error, save } = useSave();
  const [incomplete, setIncomplete] = useState(false);
  const blank: Draft = { answer: existing?.answer ?? '', guess: existing?.guess ?? '' };
  const draft = useDraft<Draft>(`answer:${day.date}`, blank);
  const { answer, guess } = draft.value;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const finalAnswer = tidy(answer);
    const finalGuess = tidy(guess);
    setIncomplete(finalAnswer === '');
    if (finalAnswer === '') return;
    const saved = await save(() =>
      backend.submitAnswer(day.date, me, finalAnswer, finalGuess === '' ? undefined : finalGuess),
    );
    // The draft is only thrown away once the answer is safely in the database.
    if (saved) {
      draft.clear(draft.value);
      onSaved();
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-6" noValidate>
      <ValueInput
        day={day}
        label="Your answer"
        value={answer}
        onChange={(value) => {
          setIncomplete(false);
          draft.update({ answer: value, guess });
        }}
      />
      <div>
        <ValueInput
          day={day}
          label={`Guess ${partnerName}’s answer`}
          hint="Optional. Goes in with yours, and is revealed with everything else."
          rows={2}
          value={guess}
          onChange={(value) => draft.update({ answer, guess: value })}
        />
        {day.type !== 'text' && guess !== '' && (
          <Button look="quiet" onClick={() => draft.update({ answer, guess: '' })}>
            Clear guess
          </Button>
        )}
      </div>

      {incomplete && (
        <Notice urgent>
          {day.type === 'text' ? 'Write an answer first.' : 'Choose an answer first.'}
        </Notice>
      )}
      {error !== null && existing && isRefused(error) ? (
        <Notice urgent>
          Too late to change it: {partnerName} has just answered. Refresh to see what they said.
        </Notice>
      ) : (
        <ErrorNotice error={error}>
          <p>What you typed is safe on this device.</p>
        </ErrorNotice>
      )}
      {!online && (
        <Notice>
          You are offline. Your draft is saved on this device, and you can submit it when you are
          back online.
        </Notice>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" look="primary" className="grow" disabled={busy || !online}>
          {busy ? 'Saving…' : existing ? 'Save changes' : 'Submit answer'}
        </Button>
        {onSkip && (
          <Button disabled={busy || !online} onClick={() => void save(onSkip)}>
            Skip
          </Button>
        )}
        {onCancel && (
          <Button
            disabled={busy}
            onClick={() => {
              draft.clear(blank);
              onCancel();
            }}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
