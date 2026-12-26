import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button, ErrorNotice, inputClass, Notice, Panel } from '../components/ui.tsx';
import { useDraft, useOnline, useRemembered, useSave } from '../data/hooks.ts';
import { useSession } from '../data/session.ts';
import { MAX_OPTION, MAX_QUESTION } from '../lib/answers.ts';
import { formatDate } from '../lib/dates.ts';
import type { CustomQuestion, QuestionType } from '../lib/types.ts';

const BLANK = { text: '', type: 'text' as QuestionType, first: '', second: '' };

export function WriteQuestion() {
  const { backend, me, partnerName } = useSession();
  const online = useOnline();
  const draft = useDraft('question', BLANK);
  const { text, type, first, second } = draft.value;
  const { busy, error, save } = useSave();
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState(false);
  const [mine, setMine] = useRemembered<CustomQuestion[] | null>('questions', null);

  const load = useCallback(
    () => backend.loadQuestions(me).then(setMine, () => undefined),
    [backend, me, setMine],
  );
  useEffect(() => void load(), [load]);

  function change(part: Partial<typeof BLANK>) {
    setProblem('');
    setSaved(false);
    draft.update({ ...draft.value, ...part });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const options = [first.trim(), second.trim()];
    if (!text.trim()) return setProblem('Write a question first.');
    if (type === 'pick' && (options.includes('') || options[0] === options[1])) {
      return setProblem('Give two different options.');
    }
    const question = { authorUid: me, text: text.trim(), type };
    const ok = await save(() =>
      backend.addQuestion(type === 'pick' ? { ...question, options } : question),
    );
    if (!ok) return;
    draft.clear(BLANK);
    setSaved(true);
    await load();
  }

  return (
    <Panel className="space-y-4">
      <h2 className="text-xl">Write a question for {partnerName}</h2>
      <p>
        It will turn up as the question of the day, for both of you, on a day neither of you
        chooses. At most two are used in any week.
      </p>
      <p className="text-sm text-muted">
        The app hides your question from {partnerName} until its day. That is good manners rather
        than security: unlike your answers, it is not locked by the database, so someone determined
        and technical could find it.
      </p>
      <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="question" className="font-semibold">
            Your question
          </label>
          <textarea
            id="question"
            rows={3}
            maxLength={MAX_QUESTION}
            aria-describedby="question-hint"
            value={text}
            onChange={(event) => change({ text: event.target.value })}
            className={`${inputClass} mt-1 resize-y`}
          />
          <p id="question-hint" className="mt-1 text-sm text-muted">
            Write {'{partner}'} and each of you will see the other’s name there.
          </p>
        </div>
        <div>
          <label htmlFor="type" className="font-semibold">
            Kind of answer
          </label>
          <select
            id="type"
            value={type}
            onChange={(event) => change({ type: event.target.value as QuestionType })}
            className={`${inputClass} mt-1`}
          >
            <option value="text">In their own words</option>
            <option value="who">Me, {partnerName} or both</option>
            <option value="pick">One of two options</option>
            <option value="scale">1 to 10</option>
          </select>
        </div>
        {type === 'pick' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="first" className="font-semibold">
                First option
              </label>
              <input
                id="first"
                maxLength={MAX_OPTION}
                value={first}
                onChange={(event) => change({ first: event.target.value })}
                className={`${inputClass} mt-1`}
              />
            </div>
            <div>
              <label htmlFor="second" className="font-semibold">
                Second option
              </label>
              <input
                id="second"
                maxLength={MAX_OPTION}
                value={second}
                onChange={(event) => change({ second: event.target.value })}
                className={`${inputClass} mt-1`}
              />
            </div>
          </div>
        )}
        {problem && <Notice urgent>{problem}</Notice>}
        <ErrorNotice error={error}>
          <p>What you typed is safe on this device.</p>
        </ErrorNotice>
        {saved && <Notice>Saved. Act natural.</Notice>}
        {!online && <Notice>You are offline. Your draft is saved on this device.</Notice>}
        <Button type="submit" look="primary" disabled={busy || !online}>
          {busy ? 'Saving…' : 'Save question'}
        </Button>
      </form>

      {mine && mine.length > 0 && (
        <div>
          <h3 className="text-lg">Questions you have written</h3>
          <ul className="mt-1 divide-y divide-hairline">
            {mine.map((question) => (
              <Written key={question.id} question={question} onDeleted={load} />
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function Written({
  question,
  onDeleted,
}: {
  question: CustomQuestion;
  onDeleted: () => Promise<void>;
}) {
  const { backend } = useSession();
  const online = useOnline();
  const { busy, error, save } = useSave();
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="wrap-anywhere">{question.text}</p>
          <p className="text-sm text-muted">
            {question.options && `${question.options.join(' or ')}. `}
            {question.usedOn ? `Asked on ${formatDate(question.usedOn)}` : 'Not asked yet'}
          </p>
        </div>
        {!question.usedOn && (
          <Button
            look="quiet"
            aria-label={`Delete “${question.text}”`}
            disabled={busy || !online}
            onClick={() =>
              void save(async () => {
                await backend.deleteQuestion(question.id);
                await onDeleted();
              })
            }
          >
            Delete
          </Button>
        )}
      </div>
      <ErrorNotice error={error} />
    </li>
  );
}
