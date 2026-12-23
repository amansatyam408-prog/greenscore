# GreenScore

A record of civic environmental work. Citizens log cleanups, tree planting and similar actions,
moderators review them, and approved actions earn points and tiers.

## Status

| Area                                                          | State   |
| ------------------------------------------------------------- | ------- |
| Accounts, roles, dashboard, feed, leaderboard, profile, admin | Working |
| Photo evidence and GPS                                        | Next    |
| Moderator decisions and appeals                               | Planned |
| Automated photo checks                                        | Planned |
| Community drives, rewards and certificates                    | Planned |

## Stack

Next.js, TypeScript, Tailwind CSS, PostgreSQL with Drizzle ORM, and Better Auth.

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
src/server       Database queries and server actions
drizzle          SQL migrations
scripts          Local database, migrations and sample data
tests            Unit tests for the rules in src/lib
```

## Design decisions

- **A score is never stored.** It is the sum of `point_entry` rows, and each row points to the
  action that earned it. A unique index stops an action from being paid twice.
- **Permissions are checked on the server** in every page and action. Hiding a link is only a
  convenience.
- **Staff pages return "not found"** to other users, so they don't reveal that they exist.
- **Names are private on request.** Private citizens leave the leaderboard and lose their name in
  the feed.
- **Role changes are recorded** in `audit_log` with who made them.
