# daily-question

A private app for two people. Each day you both get the same question, and neither of you can see the other's answer until you have given your own. It installs on iPhone and Android like an ordinary app.

It costs nothing to run. **GitHub Pages** hosts the app, and **Firebase** handles signing in and stores the answers. You do not need Firebase Hosting, and you never need to enter a payment card.

- [Setting it up](#setting-it-up)
- [Installing it on your phones](#installing-it-on-your-phones)
- [What is private, and what is not](#what-is-private-and-what-is-not)
- [Backups](#backups)
- [Troubleshooting](#troubleshooting)
- [How it behaves](#how-it-behaves)
- [For developers](#for-developers)

## Setting it up

Allow about 30 minutes. One person does this, on a computer. Google rearranges the Firebase console now and then, so if a menu is not where these steps say, use the search box at the top of the console.

**Do not put your names, email addresses, birthdays or passwords in any file in this repository.** It is public. They all go into Firebase instead.

### 1. Create the Firebase project

1. Go to [console.firebase.google.com](https://console.firebase.google.com) and sign in with a Google account.
2. Click **Create a new Firebase project**, and give it any name.
3. If it offers Google Analytics or Gemini, turn them off. The app uses neither.
4. Wait for it to finish, then click **Continue**.

New projects start on the free **Spark** plan. Stay on it.

### 2. Turn on email and password sign-in

1. In the left-hand menu, open **Security → Authentication**, and click **Get started** if you see it.
2. On the **Sign-in method** tab, choose **Email/Password**.
3. Turn on the first switch, **Email/Password**. Leave **Email link** off. Click **Save**.

### 3. Add the two of you

1. Still in Authentication, open the **Users** tab and click **Add user**.
2. Enter the first person's real email address and a temporary password. It has to be real, because password resets are sent there.
3. Do the same for the second person.
4. Each row now shows a **User UID**, a long string of letters and numbers. Copy both somewhere, and note whose is whose. You need them in step 6.

### 4. Turn off sign-up

1. Still in Authentication, open the **Settings** tab and find **User actions**.
2. Untick **Enable create (sign-up)**, and click **Save**.

If you cannot find this, carry on. A stranger who managed to create an account would still see only "No access", because the rules in step 5 allow in only the two people you name.

### 5. Create the database and publish the rules

1. In the left-hand menu, open **Databases & Storage → Firestore**, and click **Create database** (or **Add database**).
2. Choose **Standard edition**.
3. Leave the database ID as **`(default)`**. The app looks for that name, and only that database is free.
4. For the location, choose **`europe-west2 (London)`**. This cannot be changed later.
5. Choose **Production mode**, not test mode. Test mode lets anybody read everything.
6. When the database is ready, open its **Rules** tab.
7. Delete everything in the editor. Open [`firestore.rules`](firestore.rules) in this repository, copy all of it, and paste it in.
8. Click **Publish**.

The rules are what keep answers hidden, so do not skip this. If `firestore.rules` ever changes, paste and publish it again. GitHub does not do this for you.

### 6. Tell the app who you are

On the **Data** tab of the same database:

1. Click **Start collection**. For the collection ID, enter `config`. Click **Next**.
2. For the document ID, enter `couple`. Do not use Auto-ID.
3. Add these five fields, with exactly these names and types:

| Field | Type | Value |
|---|---|---|
| `members` | array | Two items, both of type **string**: person A's UID, then person B's UID |
| `names` | map | Two entries, both of type **string**. The key is a UID, and the value is that person's first name |
| `startDate` | string | The day of your first question, such as `2027-01-04`. Today is fine |
| `anniversary` | string | Month and day, such as `06-21` |
| `birthdays` | map | Two entries, both of type **string**. The key is a UID, and the value is month and day, such as `03-09` |

4. Click **Save**.

It should end up looking like this, with your own UIDs in place of the made-up ones:

```
config / couple
  members      (array)
    0: "aB3xExampleUidOfPersonA"
    1: "Zy9kExampleUidOfPersonB"
  names        (map)
    aB3xExampleUidOfPersonA: "First name"
    Zy9kExampleUidOfPersonB: "First name"
  startDate:   "2027-01-04"
  anniversary: "06-21"
  birthdays    (map)
    aB3xExampleUidOfPersonA: "03-09"
    Zy9kExampleUidOfPersonB: "11-30"
```

Dates are **strings**, not timestamps, and always month before day. It does not matter who is person A.

### 7. Connect the app to Firebase

1. Click the gear icon near the top of the left-hand menu, then **Project settings**.
2. On the **General** tab, scroll to **Your apps** and click the web icon, `</>`.
3. Enter any nickname. Leave **Firebase Hosting** unticked. Click **Register app**.
4. You are shown some code containing `const firebaseConfig = { … }`. Keep it open.
5. On GitHub, open [`src/firebaseConfig.ts`](src/firebaseConfig.ts) and click the pencil icon.
6. Copy each value between the matching quotation marks. Ignore `measurementId` if there is one.
7. Click **Commit changes** and commit to `main`.

These values are not secret, and it is normal for them to be public. They say which project to talk to, and nothing more. GitHub or Google may still email you to say that an API key is exposed. For a Firebase web app you can ignore that.

### 8. Turn on GitHub Pages

1. In this repository on GitHub, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Test and deploy**, click **Run workflow**, and run it on `main`.
4. After a few minutes there are green ticks. Your app is at:

   `https://YOUR-GITHUB-NAME.github.io/daily-question/`

From now on, every change to `main` is tested and put online by itself. If a test fails, the old version stays up.

### 9. Choose your own passwords

Each of you should do this for yourselves, so that neither knows the other's password:

1. Open the app and tap **Forgot password**.
2. Enter your email address, and follow the link you are sent. It may be in your spam folder.
3. Choose a new password, go back to the app and sign in.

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

- **Your partner's answers are locked by the database**, not just hidden by the app. Until you have answered, it refuses to hand theirs over, whatever anyone does to the app. Once you have both answered, neither answer can be changed. Answers can never be deleted, because deleting one and writing another would be a way to cheat.
- **Whoever owns the Firebase project can read everything** in the Firebase console, including answers that have not been revealed. No rule can prevent that. If it matters to you both, agree not to look.
- **Questions you write for each other are hidden by the app, not locked by the database.** Someone determined and technical could find them early.
- **Stars** can be seen only by the person who added them, apart from in the console.
- **The app's address is public**, but a stranger can get no further than the sign-in screen.
- Your phone keeps a copy of past days so that they open offline. **Signing out removes it.**

## Backups

Firebase's own backups need a paid plan, so make your own: **Settings → Export**, in the app. It saves one JSON file, which any text editor can open, with everything you are allowed to read.

- Once a month is plenty. Both of you should do it, because each export has only that person's unrevealed answers and stars.
- Keep it somewhere private. Do not put it in this repository.
- It is a record to keep. The app has no way of loading it back in.

## Troubleshooting

| What you see | What to do |
|---|---|
| **Almost ready** | `src/firebaseConfig.ts` is still blank, or the new version is not online yet. Look at the **Actions** tab |
| **No access** | The UID of this account is not in `members`, or `config/couple` does not exist, or the rules have not been published. Compare UIDs with the Users tab, character by character |
| **Nearly there** | Something in `config/couple` has the wrong name, type or format. The screen says which |
| **That email and password do not match** | Use **Forgot password**. If no email arrives, check spam, then check the address in the Users tab |
| **Today's question could not be opened** | The date on the phone is wrong. Set it to update automatically. If it is right, publish the rules again |
| **The database refused that** | The rules in Firebase are probably out of date. Publish `firestore.rules` again |
| **Today's free Firebase allowance has run out** | Two people should never get near it. It resets overnight |
| A page that is not found | GitHub Pages is not on yet, or the workflow has not finished. See step 8 |
| **Test and deploy** fails at **Deploy** | Set the Pages source to **GitHub Actions**, then run it again |
| It will not update | Close the app completely and open it again |

## How it behaves

Where the brief left something open, these are the choices made.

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
npx firebase emulators:start --only auth,firestore --project demo-daily-question
npm run seed          # Two pretend people. It prints how to sign in.
npm run dev:emulators
```

**Questions** live in [`QUESTIONS.md`](QUESTIONS.md), and a script turns them into data for every build. Add new ones at the end of a category and never renumber, because the numbers are used to tell which have been asked. A test checks the totals, so update `tests/parse-questions.test.ts` too.

**Where things are**

| Path | Contents |
|---|---|
| `firestore.rules` | Who can read and write what. The most important file here |
| `src/lib/select.ts` | How each day's question is chosen |
| `src/data/firebase.ts` | Everything that talks to Firebase |
| `src/screens`, `src/components` | What you see |
| `tests/rules` | The rules tests |
