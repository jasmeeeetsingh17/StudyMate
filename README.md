# StudyMate

A full-stack study planner. Plan tasks, focus on one at a time and see your progress.

## Features

- **Quick add:** type "physics revise optics tomorrow urgent" and the subject, due date and priority are filled in
- **Tasks:** steps, notes, priorities, search, filters, sorting, bulk actions, duplicate, and undo after deleting
- **Today:** what is overdue, due today and coming up this week
- **Calendar:** every deadline by month
- **Focus timer:** focus and break sessions, logged against a task. It keeps running if you reload the page
- **Progress:** focus minutes, finished tasks, streaks and time per subject
- **Accounts:** each student's data is private and stored in the database
- Light and dark theme, phone and desktop layouts, keyboard shortcuts (press `?`)

## Run it

You need [Node.js](https://nodejs.org/) 22.13 or newer. There is no database server to install.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created at `data/studymate.db`.

To run the production version:

```bash
npm run build
npm start
```

Open http://localhost:4000. Copy `.env.example` to `.env` to change the port or database location.

## Test

```bash
npm test
npm run lint
```

## Technology

| Part | Built with |
| --- | --- |
| Web app | React 19, React Router, Tailwind CSS 4, Vite |
| API | Node.js, Express 5, Zod |
| Database | SQLite (built into Node.js) |
| Tests | Vitest, Testing Library, Supertest |

```
server/            API, accounts, database and API tests
src/pages/         one file per screen
src/components/    shared interface pieces
src/utils/         dates, quick add, statistics
src/planner.jsx    the student's data and the actions on it
src/focusTimer.jsx the focus timer
```

### Security

Passwords are hashed with scrypt. Sessions use an HttpOnly cookie and only a hash of the session token is stored.
Login attempts are rate limited, and every query is limited to the signed-in student.

## Moving from version 2

Version 2 used Firebase accounts and kept tasks in the browser. Accounts do not carry over, so sign up again.
If old tasks are found in the same browser at the same address, **Settings > Your data** offers to import them.

## Deploying

Use a host that runs Node.js and keeps files between restarts, because the database is a file. Run `npm run build`,
start with `npm start`, point `DATABASE_PATH` at the persistent disk, and set `TRUST_PROXY=1` behind an HTTPS proxy.

## License

[MIT](LICENSE)
