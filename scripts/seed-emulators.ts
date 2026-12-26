// Fills the local emulator with two pretend people, for `npm run dev:emulators`. It cannot touch a
// real project: it only ever talks to this computer.
import { addDays, londonDate } from '../src/lib/dates.ts';

const PROJECT = 'demo-daily-question';
const STORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };

async function send(url: string, method: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, { method, headers, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${url}: ${await response.text()}`);
  return response.json();
}

const text = (stringValue: string) => ({ stringValue });
const map = (fields: Record<string, unknown>) => ({ mapValue: { fields } });

const daysAgo = Number(process.argv[2] ?? 0);
await send(`${STORE}/config/couple`, 'PATCH', {
  fields: {
    members: { arrayValue: { values: [text('a'), text('b')] } },
    names: map({ a: text('Alex'), b: text('Sam') }),
    startDate: text(addDays(londonDate(), -daysAgo)),
    anniversary: text('09-12'),
    birthdays: map({ a: text('04-03'), b: text('11-20') }),
  },
});
console.log('Sign in as Alex or Sam.');
