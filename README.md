# StudyMate

StudyMate puts classes, coursework and exams on one calendar, then helps students fit the work into the hours they have.

![Today in StudyMate](public/shots/today-light.png)

## What it does

- **Today**: the day's tasks beside the day's schedule, with a workload bar and suggestions for work that is due soon.
- **Week**: drag a task into a free gap, move it, or pull its edge to change the length.
- **Tasks**: type `physics lab report friday 90m` and the course, due date and length are filled in.
- **Courses**: tasks, exams, class times and notes for a course on one page.
- **Notes**: a rich text editor that saves as you type.
- **Focus**: a full-screen timer that logs study time against a task.
- **Insights**: study time by course, by day or by week.
- **Search**: `Ctrl K` (or `⌘ K`) finds tasks, notes, courses and pages.
- **Demo**: one click opens a sample account, deleted after a day.

## Run it

Needs Node 22 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data is kept in `data/studymate.db`. To use a hosted [Turso](https://turso.tech) database instead, copy `.env.example` to `.env.local` and fill in the two `TURSO_` values.

## Check it

```bash
npm test
npm run typecheck
npm run lint
```

## How it's built

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, TanStack Query, Drizzle ORM and libSQL.

| Folder | Holds |
| --- | --- |
| `src/app` | Pages and the JSON API |
| `src/components` | Screens and shared interface parts |
| `src/lib` | Browser logic: planning, task parsing, drag and drop, syncing |
| `src/server` | Database, migrations, accounts and sessions |
| `src/shared` | Input rules and types used on both sides |
| `tests` | API and planning tests |

Database migrations run by themselves on the first request. They only add to the version 3 tables, so existing accounts keep working.

## Deploy

On Vercel, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, then deploy. Vercel does not keep local files, so Turso is required there.
