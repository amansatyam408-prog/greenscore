# GreenScore

A record of civic environmental work. Citizens log cleanups, tree planting and similar actions,
moderators review them, and approved actions earn points and tiers.

## Status

| Area                                                          | State   |
| ------------------------------------------------------------- | ------- |
| Accounts, roles, dashboard, feed, leaderboard, profile, admin | Working |
| Photo evidence, location and community map                    | Working |
| Moderator decisions and appeals                               | Next    |
| Automated photo checks                                        | Planned |
| Community drives, rewards and certificates                    | Planned |

## Stack

Next.js, TypeScript, Tailwind CSS, PostgreSQL with Drizzle ORM, Better Auth, sharp for images, and
Leaflet with OpenStreetMap.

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
`scripts/sample-photo.ts`.

## Deploy to Vercel

`vercel.json` runs new migrations before each build and keeps the app in Singapore, so create the
Neon project in the same region. Neon's
Vercel integration sets `DATABASE_URL` and the `AWS_*` variables. The build creates the private photo
bucket. These variables are used:

| Variable                                   | Value                                        |
| ------------------------------------------ | -------------------------------------------- |
| `DATABASE_URL`                             | Pooled connection string from Neon           |
| `BETTER_AUTH_SECRET`                       | At least 32 random characters                |
| `AWS_*`                                    | Endpoint, region and keys of the photo store |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in                               |
| `ENABLE_PASSWORD_LOGIN`                    | `true` on test sites only                    |

New accounts are citizens. Make the first admin with
`update "user" set role = 'admin' where email = '…'`. Admins assign the other roles in the app.

## Commands

| Command               | Purpose                                                      |
| --------------------- | ------------------------------------------------------------ |
| `npm run check`       | Formatting, lint, types and tests                            |
| `npm run format`      | Format every file                                            |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts`          |
| `npm run db:seed`     | **Replaces** local data. Refuses to run on a remote database |

## Structure

```
src/app          Pages. (public) is open to everyone, (app) needs an account
src/components   Shared interface components
src/db           Schema and database connection
src/lib          Rules without side effects: scoring, validation, roles, dates
src/server       Database queries, server actions and photo storage
drizzle          SQL migrations
scripts          Local database, migrations and sample data
tests            Unit tests for the rules and photo processing
```

## Design decisions

- **A score is never stored.** It is the sum of `point_entry` rows, and each row points to the
  action that earned it. A unique index stops an action from being paid twice.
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
- **Role changes are recorded** in `audit_log` with who made them.
