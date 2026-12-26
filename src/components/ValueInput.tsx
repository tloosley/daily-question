import { useId } from 'react';
import { useSession } from '../data/session.ts';
import { BOTH, MAX_ANSWER } from '../lib/answers.ts';
import type { AnswerValue, Day } from '../lib/types.ts';
import { inputClass } from './ui.tsx';

interface Props {
  day: Pick<Day, 'type' | 'options'>;
  label: string;
  hint?: string;
  rows?: number;
  /** An empty string if nothing has been entered yet. */
  value: AnswerValue;
  onChange: (value: AnswerValue) => void;
}

/** An answer or a guess, in whichever form suits the question. */
export function ValueInput({ day, label, hint, rows = 4, value, onChange }: Props) {
  const id = useId();
  const { me, partner, partnerName } = useSession();
  const hintId = hint ? `${id}-hint` : undefined;
  const hintText = hint && (
    <p id={hintId} className="mt-1 text-sm text-muted">
      {hint}
    </p>
  );

  if (day.type === 'text') {
    return (
      <div>
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {hintText}
        <textarea
          id={id}
          aria-describedby={hintId}
          rows={rows}
          maxLength={MAX_ANSWER}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} mt-2 resize-y`}
        />
      </div>
    );
  }

  const choices: { value: AnswerValue; label: string }[] =
    day.type === 'who'
      ? [
          { value: me, label: 'Me' },
          { value: partner, label: partnerName },
          { value: BOTH, label: 'Both' },
        ]
      : day.type === 'pick'
        ? (day.options ?? []).map((option) => ({ value: option, label: option }))
        : Array.from({ length: 10 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));

  const layout =
    day.type === 'scale' ? 'grid-cols-5' : day.type === 'who' ? 'grid-cols-3' : 'grid-cols-2';

  return (
    <fieldset aria-describedby={hintId}>
      <legend className="font-semibold">{label}</legend>
      {hintText}
      <div className={`mt-2 grid gap-2 ${layout}`}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="grid min-h-12 cursor-pointer place-items-center rounded-2xl border border-line bg-surface px-2 py-2 text-center leading-tight wrap-anywhere has-checked:border-accent has-checked:bg-accent has-checked:font-semibold has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
            />
            {choice.label}
          </label>
        ))}
      </div>
      {day.type === 'scale' && (
        <p className="mt-1 flex justify-between text-sm text-muted" aria-hidden="true">
          <span>1 is the least</span>
          <span>10 is the most</span>
        </p>
      )}
    </fieldset>
  );
}
