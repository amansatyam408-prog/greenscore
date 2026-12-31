# GreenScore

A record of civic environmental work. Citizens log cleanups, tree planting and similar actions,
moderators review them, and approved actions earn points and tiers.

## Status

| Area                                                          | State   |
| ------------------------------------------------------------- | ------- |
| Accounts, roles, dashboard, feed, leaderboard, profile, admin | Working |
| Photo evidence, location and community map                    | Working |
| Moderator decisions, appeals and decision log                 | Working |
| Automated photo checks                                        | Working |
| Community drives, rewards and certificates                    | Working |
| Privacy notice, data download and account deletion            | Working |

## Stack

Next.js, TypeScript, Tailwind CSS, PostgreSQL with Drizzle ORM, Better Auth, sharp for images,
Leaflet with OpenStreetMap, uqr for QR codes, and ONNX Runtime for the photo checks.

## Run it locally

You need Node.js 22 or newer. Postgres is downloaded with the other packages.

```bash
npm install
cp .env.example .env.local   # then set BETTER_AUTH_SECRET
npm run db:start             # keep this running in its own terminal
npm run db:migrate
npm run db:seed              # sample data and three test accounts
npm run dev
```

Open http://localhost:3000 and sign in with a test account from the login page.

Photos are saved in `.data/uploads`. To use S3-compatible storage instead, fill in the `AWS_*`
variables in `.env.local`. This is required on Vercel. The sample photos are drawings made by
`scripts/sample-photo.ts`, and AI-generated photos for the actions that wait for a review.

## Deploy to Vercel

`vercel.json` keeps the app in Singapore, so create the Neon project in the same region. Before each
build it runs new migrations, creates the private photo bucket and checks photos that the current
model hasn't seen. Neon's Vercel integration sets `DATABASE_URL` and the `AWS_*` variables. These
variables are used:

| Variable                                   | Value                                        |
| ------------------------------------------ | -------------------------------------------- |
| `DATABASE_URL`                             | Pooled connection string from Neon           |
| `BETTER_AUTH_SECRET`                       | At least 32 random characters                |
| `AWS_*`                                    | Endpoint, region and keys of the photo store |
| `BETTER_AUTH_URL`                          | Optional. Public address used in QR codes    |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in                               |
| `ENABLE_PASSWORD_LOGIN`                    | `true` on test sites only                    |
| `CONTACT_EMAIL`                            | Public address for privacy questions         |

New accounts are citizens. Make the first admin with
`update "user" set role = 'admin' where email = '…'`. Admins assign the other roles in the app.

## Before a public launch

1. Create a Google sign-in client of type "Web application". Add
   `https://<your address>/api/auth/callback/google` as its redirect address, then set
   `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` and deploy.
2. Sign in with Google and make that account an admin. An account made with a password can also
   connect a Google account that has the same email, from the profile page.
3. Remove `ENABLE_PASSWORD_LOGIN`, because those emails are never verified. Accounts that only have a
   password can't sign in after this.
4. Set a new `BETTER_AUTH_SECRET`. This signs everyone out.
5. Set `CONTACT_EMAIL`, and ask a lawyer to read the privacy notice and terms. The main duties of
   India's data protection rules apply from 13 May 2027.
6. Replace the sample rewards.

## Commands

| Command                   | Purpose                                                      |
| ------------------------- | ------------------------------------------------------------ |
| `npm run check`           | Formatting, lint, types and tests                            |
| `npm run test:db`         | Account deletion and download, needs `npm run db:start`      |
| `npm run format`          | Format every file                                            |
| `npm run checks:run`      | Check stored photos that the current model hasn't seen       |
| `npm run checks:evaluate` | Measure the photo checks, see [ml/README.md](ml/README.md)   |
| `npm run db:generate`     | Create a migration after editing `src/db/schema.ts`          |
| `npm run db:seed`         | **Replaces** local data. Refuses to run on a remote database |

## Structure

```
src/app          Pages. (public) is open to everyone, (app) needs an account
src/components   Shared interface components
src/db           Schema and database connection
src/lib          Rules without side effects: scoring, reviews, validation, roles, dates
src/server       Database queries, server actions, photo storage and photo checks
ml               Training script and results of the photo checks
models           The trained model
drizzle          SQL migrations
scripts          Local database, migrations and sample data
tests            Unit tests, and database tests in tests/database
```

## Design decisions

- **A score is never stored.** It is the sum of `point_entry` rows, and each row points to the
  action that earned it. A unique index stops an action from paying the same person twice.
- **Permissions are checked on the server** in every page and action. Hiding a link is only a
  convenience.
- **Staff pages return "not found"** to other users, so they don't reveal that they exist.
- **Names are private on request.** Private citizens leave the leaderboard and lose their name in
  the feed.
- **Every photo is re-encoded.** The browser shrinks it to save mobile data. The server encodes it
  again, which rejects files that only look like images and removes hidden metadata.
- **Photos need permission.** They are served through `/api/photos/[id]`, never from a public bucket.
  Until an action is approved, only its author and staff can open them.
- **Public positions are rounded** to about 100 metres. Moderators see the exact pin.
- **Location is a hint, not proof.** A browser can report any position, so the source and accuracy
  are kept for the moderator and never approve an action.
- **A decision and its points are saved together.** The action is locked in one transaction, so two
  moderators can't both decide and points can't be awarded without an approval.
- **The model gives hints and people decide.** Its results become a risk score that only staff see.
  [ml/README.md](ml/README.md) lists how often it is right and what it misses.
- **Photo checks run after the reply.** A citizen never waits for them, and a failed check can't
  lose a submission. A moderator can repeat it.
- **Reviews stay independent.** Nobody can decide on their own action, and an appeal goes to someone
  other than the moderator who rejected it. An action can be appealed once, within 14 days.
- **Moderators decide on what they saw.** If the citizen replaces a photo during the review, the
  decision is refused.
- **Decisions are only ever added.** `review_decision` keeps the reviewer, reason and note, and admins
  can read it as a log. Citizens see the reason without the reviewer's name.
- **Staff changes are recorded** in `audit_log` with who made them: roles, rewards, removed
  actions, and drives that staff cancelled.
- **A drive is one action.** The organiser logs it once and marks who came, so one set of photos can't
  be sent in by everyone. A moderator sees that list and can't decide on a drive that pays them.
- **The attendance list is the organiser's word.** Moderators can't confirm it from photos, so
  people who also logged the same work themselves that day raise the risk score.
- **A certificate is a snapshot.** Its name and totals stay as they were, so a printed copy always
  matches the online check. Its random code is the only way to find it, and its owner can delete it.
- **Leaving doesn't cost others their points.** Deleting an account removes everything the person
  added. A drive that others joined passes to a nameless "Former member", without photos or the text
  they wrote.
- **Google never joins accounts by itself.** Password emails aren't verified, so someone could sign up
  with another person's address. The owner connects Google while signed in, and Google's tokens and
  photo aren't stored.
- **Only the app's own scripts run.** Every page has a content security policy with a new code for each
  request. This is off in development, which needs looser rules.
- **Admins can take down an action** with its photos and points. The reason is recorded.
- **Sample rewards can't be used.** They are marked everywhere until a partner agrees.
