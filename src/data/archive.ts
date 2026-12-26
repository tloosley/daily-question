import { answerId } from '../lib/answers.ts';
import { dateRange } from '../lib/dates.ts';
import type { Archive } from '../lib/stats.ts';
import type { Session } from './session.ts';

/** Reads every day so far. After the first time, nearly all of it comes from this device. */
export async function loadArchive(
  session: Session,
  today: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Archive> {
  const { backend, couple, me, partner } = session;
  const [days, statuses, reactions] = await Promise.all([
    backend.loadDays(couple.startDate, today),
    backend.loadStatuses(dateRange(couple.startDate, today), couple.members),
    backend.loadReactions(),
  ]);
  const answered = new Set(
    statuses.filter((s) => s.state === 'answered').map((s) => answerId(s.date, s.uid)),
  );
  const both = days
    .map((day) => day.date)
    .filter((date) => couple.members.every((uid) => answered.has(answerId(date, uid))));
  const answers = await backend.loadRevealed(both, me, partner, (done) =>
    onProgress?.(done, both.length),
  );
  return { days, statuses, answers, reactions };
}

/** Everything this person may read, for keeping. */
export async function exportEverything(session: Session, today: string): Promise<string> {
  const { backend, couple, me } = session;
  const [archive, stars, questions] = await Promise.all([
    loadArchive(session, today),
    backend.loadStars(me),
    backend.loadQuestions(me),
  ]);
  const have = new Set(archive.answers.filter((a) => a.uid === me).map((a) => a.date));
  const waiting = archive.statuses
    .filter((s) => s.uid === me && s.state === 'answered' && !have.has(s.date))
    .map((s) => s.date);
  const own = await backend.loadOwn(waiting, me);

  const inOrder = <T extends { date: string }>(items: T[]) =>
    [...items].sort((x, y) => (x.date < y.date ? -1 : 1));
  return JSON.stringify(
    {
      app: 'Daily Question',
      exportedOn: today,
      exportedBy: me,
      note: 'Answers from your partner are included only for days you have both answered. Questions they have written for you, but which have not been asked yet, are left out.',
      couple,
      days: archive.days,
      answers: inOrder([...archive.answers, ...own]),
      statuses: inOrder(archive.statuses),
      reactions: inOrder(archive.reactions),
      questionsYouWrote: questions,
      starredDays: [...stars].sort(),
    },
    null,
    2,
  );
}
