// Fills the local emulators with two pretend people, for `npm run dev:emulators`. It cannot touch a
// real project: it only ever talks to this computer.
import { addDays, londonDate } from '../src/lib/dates.ts';

const PROJECT = 'demo-daily-question';
const AUTH = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1`;
const STORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };

async function send(url: string, method: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, { method, headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${url}: ${await response.text()}`);
  return response.json();
}

const text = (stringValue: string) => ({ stringValue });
const map = (fields: Record<string, unknown>) => ({ mapValue: { fields } });

const people = [
  { localId: 'uid-alex', email: 'alex@example.com', password: 'password' },
  { localId: 'uid-sam', email: 'sam@example.com', password: 'password' },
  { localId: 'uid-stranger', email: 'stranger@example.com', password: 'password' },
];
for (const person of people) {
  await send(`${AUTH}/projects/${PROJECT}/accounts`, 'POST', person).catch(() => undefined);
}

const daysAgo = Number(process.argv[2] ?? 0);
await send(`${STORE}/config/couple`, 'PATCH', {
  fields: {
    members: { arrayValue: { values: [text('uid-alex'), text('uid-sam')] } },
    names: map({ 'uid-alex': text('Alex'), 'uid-sam': text('Sam') }),
    startDate: text(addDays(londonDate(), -daysAgo)),
    anniversary: text('09-12'),
    birthdays: map({ 'uid-alex': text('04-03'), 'uid-sam': text('11-20') }),
  },
});
console.log('Sign in as alex@example.com or sam@example.com. Both passwords are "password".');
