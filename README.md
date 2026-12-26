# daily-question

An app for two people. Each day you both get the same question, and the app keeps the other person's answer hidden until you have given your own. It installs on iPhone and Android like an ordinary app.

It costs nothing to run. **GitHub Pages** hosts the app, and **Firebase** stores the answers. You do not need Firebase Hosting, and you never need to enter a payment card.

There are no passwords. You each sign in with a username, and **anyone who finds the app's address could read or change what is in it**. See [What is private, and what is not](#what-is-private-and-what-is-not).

- [Setting it up](#setting-it-up)
- [Installing it on your phones](#installing-it-on-your-phones)
- [What is private, and what is not](#what-is-private-and-what-is-not)
- [Backups](#backups)
- [Troubleshooting](#troubleshooting)
- [How it behaves](#how-it-behaves)
- [For developers](#for-developers)

## Setting it up

Allow about 15 minutes. One person does this, on a computer. Google rearranges the Firebase console now and then, so if a menu is not where these steps say, use the search box at the top of the console.

**Do not put your names, birthdays or answers in any file in this repository.** It is public. The app asks for them in step 5 and keeps them in Firebase.

### 1. Create the Firebase project

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and sign in with a Google account.
2. Click **Create a new Firebase project**, and give it any name.
3. If it offers Google Analytics or Gemini, turn them off. The app uses neither.
4. Wait for it to finish, then click **Continue**.

New projects start on the free **Spark** plan. Stay on it. If you have already turned on Hosting or Authentication, leave them. They do no harm, and the app does not use them.

### 2. Create the database and publish the rules

1. In the left-hand menu, open **Databases & Storage → Firestore**.
2. If there is no database yet, click **Create database** (or **Add database**):
   - Choose **Standard edition**.
   - Leave the database ID as **`(default)`**. The app looks for that name, and only that database is free.
   - Choose a location near you, such as **`europe-west2 (London)`**. This cannot be changed later, but any location works.
   - Choose **Production mode**.
3. Open the database's **Rules** tab.
4. Delete everything in the editor. Open [`firestore.rules`](firestore.rules) in this repository, copy all of it, and paste it in.
5. Click **Publish**.

Do not skip the rules, whichever mode you chose. With Firebase's own rules the app is either refused straight away (production mode) or stops working after 30 days (test mode). If `firestore.rules` ever changes, paste and publish it again. GitHub does not do this for you.

### 3. Connect the app to Firebase

1. Click the gear icon near the top of the left-hand menu, then **Project settings**.
2. On the **General** tab, scroll to **Your apps**. If there is no web app there, click the web icon, `</>`, enter any nickname, and click **Register app**.
3. You are shown some code containing `const firebaseConfig = { … }`. Keep it open.
4. On GitHub, open [`src/firebaseConfig.ts`](src/firebaseConfig.ts) and click the pencil icon.
5. Copy each value between the matching quotation marks. Ignore `measurementId` if there is one.
6. Click **Commit changes** and commit to `main`.

These values are not secret, and it is normal for them to be public. They say which project to talk to, and nothing more. GitHub or Google may still email you to say that an API key is exposed. For a Firebase web app you can ignore that.

### 4. Turn on GitHub Pages

1. In this repository on GitHub, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**, not "Deploy from a branch".
3. Open the **Actions** tab, choose **Test and deploy**, click **Run workflow**, and run it on `main`.
4. After a few minutes there are green ticks. Your app is at:

   `https://YOUR-GITHUB-NAME.github.io/daily-question/`

From now on, every change to `main` is tested and put online by itself. If a test fails, the old version stays up.

### 5. Tell the app who you are

1. Open the app. The first time, it asks for two usernames, your birthdays and your anniversary. First names make good usernames, because the app uses them in questions too.
2. Click **Start**. You are now signed in as the first person.
3. Your partner opens the same address and signs in with their username. Capitals do not matter.

Do this soon after the app goes online, as whoever opens it first is asked. You can do it only once. To correct something later, open **Firestore → Data → config → couple** in the Firebase console. Person `a` is whoever filled in the form, and `b` is their partner. Dates are month before day, such as `06-21`.

## Installing it on your phones

**iPhone**

1. Open the app's address in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open it from the Home Screen and sign in again. iPhones keep the two separate.

**Android**

1. Open the app's address in **Chrome**.
2. Tap the menu with three dots, then **Add to Home screen**, then **Install**.

You stay signed in between visits. When there is a new version, the app offers **Refresh to update**.

## What is private, and what is not

There are no passwords, which keeps things simple but means the app runs on trust.

- **Anyone who knows the app's address could get in**, and so could anyone who finds the Firebase project named in this public repository. They could read every answer, name and birthday, and add answers of their own. A username is a label, not a lock. Do not write anything here that would do harm if a stranger read it.
- **Your partner's answer is hidden by the app, not by the database.** The app never fetches it until you have answered, so you will not see it by accident. Someone determined could look, or could sign in as you. The same goes for the questions you write for each other and for stars.
- **What the database does enforce:** once you have both answered, neither answer can be changed, and answers can never be deleted. This applies to strangers too.
- Your phone keeps a copy of past days so that they open offline. **Signing out removes it.**

## Backups

Firebase's own backups need a paid plan, so make your own: **Settings → Export**, in the app. It saves one JSON file, which any text editor can open, with everything the app shows you.

- Once a month is plenty. Both of you should do it, because each export has only that person's unrevealed answers and stars.
- Keep it somewhere private. Do not put it in this repository.
- It is a record to keep. The app has no way of loading it back in.

## Troubleshooting

| What you see | What to do |
|---|---|
| **Almost ready** | `src/firebaseConfig.ts` is still blank, or the new version is not online yet. Look at the **Actions** tab |
| **Could not open**, and Firebase is refusing | The rules have not been published, or test mode has run out. Do step 2 |
| **Could not open**, and there is no connection, but there is | The Firestore database does not exist, or `src/firebaseConfig.ts` has a mistake in it |
| **That is not one of the two usernames** | Check the spelling. The usernames are in the Firebase console, under **Firestore → Data → config → couple → names** |
| **Nearly there** | Something in `config/couple` was given the wrong name, type or format when it was corrected. The screen says which |
| **Today's question could not be opened** | The date on the phone is wrong. Set it to update automatically. If it is right, publish the rules again |
| **The database refused that** | The rules in Firebase are probably out of date. Publish `firestore.rules` again |
| **Today's free Firebase allowance has run out** | Two people should never get near it. It resets overnight |
| A page that is not found | GitHub Pages is not on yet, or the workflow has not finished. See step 4 |
| **Test and deploy** fails at **Deploy** | Set the Pages source to **GitHub Actions**, then run it again |
| It will not update | Close the app completely and open it again |

## How it behaves

Where the brief left something open, these are the choices made.

**Signing in**

- `PROMPT.md` asks for email and password accounts, with answers locked by the database. The owner later chose usernames alone, so there are no accounts and the lock is in the app instead.
- Each device remembers who is using it until they sign out.

**Questions**

- The day changes at midnight in London, wherever you both are.
- A day has a question only if one of you opens the app that day. If neither of you does, nothing is used up and there is nothing to catch up on.
- If two special dates coincide, the order is anniversary, person A's birthday, person B's birthday, Valentine's Day, New Year's Day. A birthday on 29 February moves to the 28th in other years.
- Your own questions are used oldest first: at most two in any seven days, and never two days running. You can delete one until it has been asked.
- Special dates and your own questions have no depth, so they do not count towards the limit on deep ones.
- Selection looks ahead, so the last questions in the bank can still be asked within the limits. If you add several deep questions part-way through, older light ones may be repeated between them.

**Answers**

- Your partner can see that you skipped, but not why.
- An answer cannot be saved without your partner being told that you have answered.
- You can react with one of six emoji. The database rejects anything else.
- A star marks a whole day, meaning both answers.

**Numbers**

- The streak counts days in a row that you both answered. A skipped day is passed over without breaking it, and answering late repairs it.
- In guess accuracy, "Close" is worth half. Guesses in words count once they have been judged.

**Offline**

- The filters in History cover the days loaded so far, and it says how far back that is.
- Past days open offline if that device has loaded them before.

**Keeping within the free allowance**

- The app listens live only to today. Anything that can no longer change is read once and then kept on the device.
- A new phone joining after a year reads a few thousand documents, once. The free allowance is 50,000 a day.

## For developers

You need Node 24. The security rules tests also need Java 25.

| Command | What it does |
|---|---|
| `npm ci` | Installs everything |
| `npm run check` | Type check, lint, tests and production build, side by side |
| `npm run test:rules` | Tests `firestore.rules` in the Firestore emulator |
| `npm run dev` | Runs the app on this computer |

To try it with no Firebase project, use three terminals:

```sh
npx firebase emulators:start --only firestore --project demo-daily-question
npm run seed          # Two pretend people, Alex and Sam. Leave this out to see the first-time screen.
npm run dev:emulators
```

**Questions** live in [`QUESTIONS.md`](QUESTIONS.md), and a script turns them into data for every build. Add new ones at the end of a category and never renumber, because the numbers are used to tell which have been asked. A test checks the totals, so update `tests/parse-questions.test.ts` too.

**Where things are**

| Path | Contents |
|---|---|
| `firestore.rules` | What the database accepts |
| `src/lib/select.ts` | How each day's question is chosen |
| `src/data/firebase.ts` | Everything that talks to Firebase |
| `src/screens`, `src/components` | What you see |
| `tests/rules` | The rules tests |
