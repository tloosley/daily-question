# Build prompt: Daily Question

Build a complete, private two-person web app in this repository. Each day, both people get the same question. Neither can see the other's answer until they have submitted their own. It is an installable PWA for iPhone and Android, hosted on GitHub Pages and synced through Firebase. "Daily Question" is a working title.

This prompt is the full specification. `QUESTIONS.md` is the question bank.

## Constraints

- It must run at no cost on GitHub Pages (public repo) and the Firebase Spark plan.
- Do not use anything needing the Blaze plan, including Cloud Functions and Cloud Storage.
- No other backend, analytics, external API, remote font or CDN asset.
- Never commit names, email addresses, passwords, user IDs, birthdays or answers.
- Two users only. There is no sign-up screen.

## How to work

1. Inspect the repository first and keep existing files.
2. Follow the phases in order. Run type checking, lint, tests and the production build after each.
3. Commit after each phase if permitted.
4. For small gaps, choose the simplest option and record it in `README.md`.
5. No placeholder screens, dead buttons or TODOs.
6. Never claim to have checked something you did not run.

## Stack

Vite, React, TypeScript (strict), Tailwind CSS, Firebase modular SDK (Auth and Firestore), React Router with hash routing, `vite-plugin-pwa`, Vitest, React Testing Library and `@firebase/rules-unit-testing` with the Firebase Emulator Suite. Use current, compatible versions.

## Sign-in

- Email and password only. The owner creates both accounts in the Firebase console and disables sign-up there.
- Include "Forgot password", so that each person can set a password the other does not know.
- Stay signed in between visits. Include sign out.
- Show a plain "No access" screen to any account that is not one of the two members.
- Put the Firebase web config in `src/firebaseConfig.ts`. It is not a secret; the security rules are what protect the data. If it is blank, show a setup screen rather than crashing.

## Data model

| Path | Contents | Written by |
|---|---|---|
| `config/couple` | `members` (two UIDs, person A first), `names` (UID to name), `startDate`, `anniversary`, `birthdays` (UID to `MM-DD`) | Console only |
| `days/{date}` | `questionId`, and a snapshot of `text`, `type`, `options`, `category`, `depth` | First member to open that day; never edited |
| `answers/{date}_{uid}` | `date`, `uid`, `answer`, `guess?`, `createdAt`, `updatedAt` | That member |
| `status/{date}_{uid}` | `date`, `uid`, `state`: `answered` or `skipped`. No answer content | That member |
| `reactions/{date}_{uid}` | One emoji, a comment up to 500 characters, and a judgement on the partner's guess | That member |
| `customQuestions/{id}` | `authorUid`, `text`, `type`, `options?`, `createdAt`, `usedOn?` | A member |
| `stars/{uid}/items/{id}` | Privately bookmarked answers | That member |

Write an answer and its status in one batch.

## Security rules (the most important part)

Default deny. Write `firestore.rules` to enforce all of the following in the database, not only in the interface:

1. Only the two UIDs in `config/couple` can read or write anything. No client can write `config`.
2. A member can always read their own answer. They can read their partner's answer for a date only if their own answer for that date exists.
3. A member can write only their own documents.
4. A member can edit their answer only while the partner has no answer for that date. After both have answered, it is locked.
5. Status documents are readable by both members and cannot contain answer text. A status of `answered` is valid only if the matching answer exists after the write.
6. Reactions can be written only when both answers exist for that date.
7. `days` documents can be created but not changed or deleted.
8. Stars are visible only to their owner.
9. Validate field names, types and lengths (answers up to 2,000 characters).

Fetch answers by document ID. Rules do not filter query results, so a query over partner answers will fail.

Required rules tests in the emulator: a stranger reads nothing; A cannot read B's answer before answering; A can afterwards; A cannot write as B; neither can edit once both have answered; status cannot claim an answer that does not exist; early reactions are rejected. If the emulator cannot run here, say so and do not report the rules as tested.

## Choosing the question

- The day changes at midnight **Europe/London** for both people, wherever they are. Store dates as `YYYY-MM-DD` and handle clock changes.
- The first member to open the day creates `days/{date}` in a transaction. The other reads it.
- Order of priority: a special-date question; an unused custom question written by the partner of whoever it is meant for (no more than two a week); otherwise the bank.
- Never repeat a bank question until all have been used.
- Keep the tone mostly playful. Depth 1 only for the first 14 days. After that, no more than two depth 3 questions in any seven days, and never on consecutive days.
- Special-date questions have no depth and are exempt from the depth and category limits.
- Do not use the same category two days running.
- Selection from the bank is a pure function seeded by the date, with tests.
- Parse `QUESTIONS.md` into typed data with a build script. Do not retype or reword questions. Test that there are 365 with unique IDs.

## Question types

- **Text:** free answer.
- **Who:** "Me", "{partner}" or "Both". Store the chosen person's UID or `both`, never "me", so that matching works.
- **Pick:** one of two options.
- **Scale:** 1 to 10.
- Every question also offers an optional "Guess {partner}'s answer" field, submitted with your own answer.
- "Who", "pick" and "scale" matches are scored automatically (scale: within 1). For text, the partner marks a guess as "Spot on", "Close" or "Not quite".
- Each question also has a **Skip** button. Skipping has no penalty and reveals nothing. A skipped day can still be answered later.

## Screens

Bottom tabs: **Today**, **History**, **About us**, **Settings**.

**Today**
- The question, its category, the answer input and the guess field
- Before submitting: "{partner} has answered" or "{partner} has not answered yet"
- After submitting: your answer, then a waiting state or the reveal, updating live
- After the reveal: react, comment, judge the guess and star

**History**
- Every past day, newest first, with filters for category, unanswered and starred
- "Your turn" at the top: days your partner answered and you have not
- Any past day can be answered later, with the same reveal rule

**About us**
- Revealed answers grouped by category, with search, as a record of what you have learned
- Matches, guess accuracy for each person, total days both answered, and a shared streak
- "On this day" from one month and one year ago

**Settings**
- Write a question for your partner. Do not show it to them until its day. State that this is hidden by the app, not secured by the database.
- Theme, export of everything you are allowed to read as JSON, install instructions, sign out

## Design

- Warm, playful and light-hearted, with witty but short waiting and match messages. One accent colour, system fonts, generous spacing.
- A gentle card-flip reveal, disabled when reduced motion is on.
- Widths from 320 px, light and dark themes, safe-area insets.
- Controls at least 44 px, inputs at least 16 px, visible focus, labelled fields, WCAG 2.2 AA contrast.
- British English.

## Offline and errors

- Cache the app shell and use Firestore's persistent cache so that past days open offline.
- Keep unsent drafts on the device. Require a connection to submit, and say so clearly.
- Never lose typed text when a save fails.
- Offer "Refresh to update" when a new version is ready.

## Usage

Keep reads low: listen live only to today's documents, page History 30 days at a time, and reuse the cache.

## Deployment

- A GitHub Actions workflow that tests, builds and deploys to GitHub Pages from the default branch.
- Set Vite's `base` and the manifest scope from the repository name.
- Include original icons, a manifest and an Apple touch icon.

## Phases

1. Setup, question parser, selection logic and tests
2. Security rules and emulator tests
3. Sign-in, Today and the reveal
4. History, catch-up, reactions and guesses
5. About us, custom questions, export
6. PWA, accessibility, deployment and README

For a first release, phases 1 to 3 plus deployment must work on their own.

## README

Write click-by-click Firebase console steps for a beginner: create a Spark project; enable Email/Password; add two users; disable sign-up; create Firestore in `europe-west2` in production mode (not test mode); publish the rules; create `config/couple` with exact field types; register a web app and copy its config. Then cover GitHub Pages setup, installing on both phones, backups and troubleshooting.

At the end, report what was built, the commands run and their results, what was not verified, and what the owner must do.
