import { useState } from 'react';
import { useDraft, useOnline, useSave, type useStars } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { JUDGEMENTS, MAX_COMMENT, REACTIONS } from '../lib/answers.ts';
import type { Reaction, ReactionChange } from '../lib/types.ts';
import { Button, ErrorNotice, inputClass, Panel } from './ui.tsx';

interface Props {
  date: string;
  /** This person's reaction so far. Undefined until it is known, null if there is none. */
  current: Reaction | null | undefined;
  onSaved: () => void;
}

const toggle =
  'min-h-11 rounded-full border border-line bg-surface px-3 py-1 aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent disabled:opacity-60';

function useReaction({ date, current, onSaved }: Props) {
  const { backend, me } = useSession();
  const online = useOnline();
  const { busy, error, save } = useSave();
  async function change(part: ReactionChange): Promise<boolean> {
    const saved = await save(() => backend.saveReaction(date, me, part));
    if (saved) onSaved();
    return saved;
  }
  return { change, error, disabled: busy || !online || current === undefined, online };
}

/** For deciding how close a written guess was. */
export function Judge(props: Props) {
  const { partnerName } = useSession();
  const { change, error, disabled } = useReaction(props);
  return (
    <div role="group" aria-label={`How close was ${partnerName}’s guess?`} className="mt-3">
      <p className="mb-2 font-semibold" aria-hidden="true">
        How close was that?
      </p>
      <div className="flex flex-wrap gap-2">
        {JUDGEMENTS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`${toggle} px-4`}
            aria-pressed={props.current?.judgement === value}
            disabled={disabled}
            onClick={() => void change({ judgement: value })}
          >
            {label}
          </button>
        ))}
      </div>
      <ErrorNotice error={error} />
    </div>
  );
}

export function Reactions(props: Props & { theirs: Reaction | null | undefined }) {
  const { partnerName } = useSession();
  const { current, theirs, date } = props;
  const { change, error, disabled, online } = useReaction(props);
  const theirEmoji = REACTIONS.find((r) => r.emoji === theirs?.emoji);

  return (
    <Panel className="space-y-5">
      {(theirEmoji || theirs?.comment) && (
        <div className="rounded-2xl bg-sunk px-4 py-3">
          <p className="text-sm text-muted">
            {partnerName}{' '}
            {theirEmoji ? (
              <>
                reacted <span aria-hidden="true">{theirEmoji.emoji}</span>
                <span className="sr-only">{theirEmoji.name}</span>
              </>
            ) : (
              'said'
            )}
          </p>
          {theirs?.comment && (
            <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{theirs.comment}</p>
          )}
        </div>
      )}
      <div role="group" aria-label="React">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(2.75rem,1fr))] gap-2">
          {REACTIONS.map(({ emoji, name }) => {
            const pressed = current?.emoji === emoji;
            return (
              <button
                key={emoji}
                type="button"
                className={`${toggle} px-0! text-xl`}
                aria-label={name}
                aria-pressed={pressed}
                disabled={disabled}
                onClick={() => void change({ emoji: pressed ? undefined : emoji })}
              >
                {emoji}
              </button>
            );
          })}
        </div>
      </div>
      {current !== undefined && (
        <Comment
          key={current?.comment ?? ''}
          date={date}
          saved={current?.comment ?? ''}
          disabled={disabled}
          change={change}
        />
      )}
      <ErrorNotice error={error} />
      {!online && <p className="text-muted">You are offline, so reacting will have to wait.</p>}
    </Panel>
  );
}

function Comment({
  date,
  saved,
  disabled,
  change,
}: {
  date: string;
  saved: string;
  disabled: boolean;
  change: (part: ReactionChange) => Promise<boolean>;
}) {
  const draft = useDraft(`comment:${date}`, saved);
  const text = draft.value.trim();
  const id = `comment-${date}`;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void change({ comment: text || undefined }).then((ok) => ok && draft.clear(text));
      }}
    >
      <label htmlFor={id} className="font-semibold">
        Comment
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={MAX_COMMENT}
        value={draft.value}
        onChange={(event) => draft.update(event.target.value)}
        className={`${inputClass} mt-1 resize-y`}
      />
      {text !== saved && (
        <Button type="submit" className="mt-2" disabled={disabled}>
          {text ? 'Save comment' : 'Remove comment'}
        </Button>
      )}
    </form>
  );
}

export function StarButton({ date, stars }: { date: string; stars: ReturnType<typeof useStars> }) {
  const online = useOnline();
  const { busy, error, save } = useSave();
  const [touched, setTouched] = useState(false);
  if (!stars.dates) return null;
  const starred = stars.dates.includes(date);
  return (
    <div className="text-center">
      <button
        type="button"
        className={`${toggle} px-5 font-medium`}
        aria-pressed={starred}
        disabled={busy || !online}
        onClick={() => {
          setTouched(true);
          void save(() => stars.setStar(date, !starred));
        }}
      >
        <span aria-hidden="true">{starred ? '★' : '☆'}</span>{' '}
        {starred ? 'Starred' : 'Star this one'}
      </button>
      {touched && starred && (
        <p className="mt-1 text-sm text-muted">Only you can see your stars.</p>
      )}
      <ErrorNotice error={error} />
    </div>
  );
}
