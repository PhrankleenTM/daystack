# Daystack

> Read this file first. It describes the whole project and where work stopped.

## 1. Overview
Daystack is a web app that shows a learner today's study task, emails one reminder a day, and brings unfinished tasks forward to the next day. It ships with a 315-task DevOps roadmap that starts on 31 December 2026 by default. It is for self-taught beginners studying 1.5 to 3.5 hours a day.

Tagline: "Stack one day at a time."

Source documents (outside the project, in `C:\Users\DELL\Downloads`):
- `AGENT-CONFIG.md`: the rulebook for how work is proposed, approved and recorded.
- `Daystack product requirements.md`: the full product spec (PRD), dated Dec 24, 2026.
- `daystack-build-kit.zip`: contains `roadmap.json` (315 tasks) and `brand/` logo files. Not copied into the project yet.

## 2. Current Status
- Stage: Building
- Last updated: 2026-12-26
- Last completed step: Step 8 Email templates, hourly job route, unsubscribe, GitHub Actions workflow. Steps 6–7 now use real DB/auth APIs: session-based `/api/me`, `/api/today` (carry-over, check, skip, note, reschedule), `/api/calendar`, `/api/progress` (streaks, phases), admin roadmap CRUD/order and admin users role/ban, working email/password sign-up/sign-in. Fixed blank screen on localhost:5173 (`usePathname` not exported by react-router 8, broken imports, Express 5 wildcard crash). Checks: `npm run typecheck`, `npm run lint`, `npm test` (13 tests), `npm run build` all pass; headless Chrome renders all 9 routes; `/api/health` returns `{"status":"ok"}`. UI polish (Step 9): auth cards centered, nav active-link highlighting, Progress page stat cards + phase progress bar + phase breakdown, calendar day status chips; design decisions recorded in `design-system/daystack/MASTER.md`. UI overhaul (this batch): installed `@phosphor-icons/react` (Nav, Today Check/Skip, Admin edit/delete, user ban/unban, test reminder, calendar prev/next), Calendar rewritten as a month grid (Sun–Sat header, day cells with status dots, today highlight, click a day for its tasks), Progress rewritten as a dashboard (stat cards, SVG phase-progress ring, per-phase completion bars, last-7-days activity chart; `/api/progress` now returns per-phase `{done,total}` and a 7-day `last7` array).
- Currently working on: Step 9 Polish: loading, empty and error states, mobile, keyboard, CI, README, deploy notes.

## 3. Next Steps
1. Polish: loading, empty and error states, mobile, keyboard, CI, README, deploy notes.

## 4. Tech Stack
From the PRD (Dec 24, 2026). Nothing is installed yet.

| Part | Choice | Notes |
|------|--------|-------|
| Runtime | Node.js 22.12+ (local machine has 26.13.0), npm workspaces (npm 11.20.0) | Needed for Prisma 7 on Neon |
| Frontend | React, TypeScript strict, Vite | |
| Routing and data | React Router, TanStack Query | `useState` for local interface state only |
| Styling and forms | Tailwind CSS, React Hook Form, Zod | Brand tokens as CSS variables |
| Fonts | Space Grotesk 600/700 (headings), Inter 400/600 (body) via `@fontsource` | No font CDN |
| Backend | Express 5, TypeScript | One service serves API and built React app |
| Database | Neon Postgres | Pooled URL at runtime, direct URL for migrations |
| ORM | Prisma 7 pinned, `@prisma/adapter-neon` | |
| Auth | Better Auth, Prisma adapter, admin plugin | Cookie sessions |
| Email | Resend | |
| Dates | Luxon | Timezone logic lives on the server |
| Scheduler | GitHub Actions, hourly | Calls `POST /api/jobs/reminders` |
| Tests | Vitest, Supertest, Playwright | |
| Hosting | Render web service | Not part of local setup |

## 5. Folder Structure
Project root: `C:\Users\DELL\OneDrive\Cloud Backup\DAYTASKK`.
```text
package.json               npm workspaces and root scripts
tsconfig.base.json         shared strict TypeScript settings
eslint.config.js           lint rules for all workspaces
shared/src/index.ts        shared constants and (later) Zod schemas
server/src/index.ts        starts Express on PORT (4000)
server/src/app.ts          Express app, health route, serves client build
server/prisma/roadmap.json 315-task roadmap copied from the build kit
client/index.html          Vite entry
client/vite.config.ts      React + Tailwind plugins, /api proxy
client/public/brand/       logo, mark, dark logo, brand sheet
client/src/main.tsx        React entry, fonts, TanStack Query, router
client/src/App.tsx         routes
client/src/pages/          LandingPage, NotFoundPage
client/src/styles/index.css brand CSS variables and base styles
design-system/daystack/MASTER.md  UI design decisions and page patterns
```

## 6. Features
| Feature | Status (Not started / In progress / Done) | Where it lives |
|---------|------------------------------------------|----------------|
| Landing page, sign up, sign in | Done | `client/src/pages/AuthPage.tsx` (password reset not implemented) |
| Onboarding (start date, timezone, reminder hour, reminders on/off) | Done | `client/src/pages/TodayPage.tsx` (embedded) |
| Today checklist with carry-over, check, skip, note, reschedule | Done | `client/src/pages/TodayPage.tsx` |
| Calendar (done, missed, rest, upcoming days) | Done | `client/src/pages/CalendarPage.tsx` |
| Progress and streaks (current, best, by phase) | Done | `client/src/pages/ProgressPage.tsx` |
| Settings (name, timezone, reminder, email on/off) | Done | `client/src/pages/SettingsPage.tsx` (password change/delete account not implemented) |
| Admin roadmap (search, add, edit, archive, reorder) | Done | `client/src/pages/AdminRoadmapPage.tsx` |
| Admin users (list, role change, ban/unban, send test email) | Done | `client/src/pages/AdminUsersPage.tsx` |
| Daily email reminder job and unsubscribe | Done | `server/src/emails/reminder.ts`, `server/src/routes/api.ts`, `.github/workflows/reminders.yml` |
| 315-task DevOps roadmap seed | Done | `server/prisma/roadmap.json` (built from kit) |

Not in the MVP: social login, mobile apps, push notifications, payments, SMS or WhatsApp reminders, users building their own roadmaps.

## 7. Database
Not created yet. Planned models from the PRD:
- Better Auth tables: `user`, `session`, `account`, `verification` (generated with `npx auth@latest generate`).
- `Profile`: linked to `user` (cascade delete), timezone (default `Africa/Lagos`), startDate, reminderHour (default 7), emailReminders (default true).
- `RoadmapTask`: sequence (unique), week, phase, title, weekGoal, resourceUrl, archivedAt, linked userTasks. 315 rows seeded from `roadmap.json`.
- `UserTask`: links user to roadmap task (unique per pair), scheduledDate, status (`pending` / `done` / `skipped`), completedOn, note. Index on user, status, scheduledDate.
- `ReminderLog`: one row per user per local date (unique), so the job cannot email twice in one day.

## 8. API / Routes
Not built yet. Planned from the PRD:

| Method and path | Access | Purpose |
| --- | --- | --- |
| `ALL /api/auth/*splat` | Public | Better Auth handler, mounted before `express.json()` |
| `GET /api/health` | Public | Liveness check |
| `GET`, `PATCH /api/me` | User | Profile and settings |
| `POST /api/me/enrol` | User | Set start date and create the schedule once |
| `GET /api/today` | User | Today's list, carried days, streak |
| `GET /api/calendar?month=YYYY-MM` | User | Day statuses and tasks |
| `GET /api/progress` | User | Totals, streaks, phases |
| `PATCH /api/tasks/:id` | User, owner only | Status or note |
| `POST /api/schedule/reschedule` | User | Redate pending tasks |
| `GET`, `POST /api/admin/tasks` | Admin | List and create roadmap tasks |
| `PATCH`, `DELETE /api/admin/tasks/:id` | Admin | Edit and archive |
| `PUT /api/admin/tasks/order` | Admin | Reorder |
| `POST /api/admin/test-reminder` | Admin | Send test email to own address |
| `POST /api/jobs/reminders` | `CRON_SECRET` header | Hourly email job |
| `GET`, `POST /api/unsubscribe` | Signed token | Confirm, then turn reminders off |

User management uses Better Auth admin endpoints.

Planned frontend routes: `/`, `/sign-up`, `/sign-in`, `/forgot-password`, `/reset-password`, `/onboarding`, `/today`, `/calendar`, `/progress`, `/settings`, `/admin/roadmap`, `/admin/users`.

## 9. Environment Variables
Names from the PRD. No values are stored here.
- `DATABASE_URL`: Neon pooled connection string used at runtime.
- `DATABASE_URL_UNPOOLED`: Neon direct connection string used for migrations.
- `BETTER_AUTH_SECRET`: secret used by Better Auth to sign sessions and tokens.
- `BETTER_AUTH_URL`: base URL of the server for Better Auth.
- `APP_URL`: public URL of the app, used in emails.
- `RESEND_API_KEY`: Resend API key for sending email.
- `EMAIL_FROM`: sender address for reminder and verification emails.
- `CRON_SECRET`: shared secret the hourly job sends in a header.
- `ADMIN_EMAIL`: email address used to create the first admin.

## 10. How to Run
- Install: `npm install`
- Dev (server on 4000, client on 5173): `npm run dev`
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Build: `npm run build`
- Start built app: `npm start`
- Database commands (added in Step 2): `npm run db:generate`, `npm run db:migrate`, `npm run db:deploy`, `npm run db:seed`
- Tests: `npm test`

## 11. Decisions
- 2026-12-24 (PRD): Use one Express 5 service for API and built React app; no CORS.
- 2026-12-24 (PRD): Pin Prisma 7 with `@prisma/adapter-neon`.
- 2026-12-24 (PRD): Self-host Better Auth in Express with cookie sessions and admin plugin.
- 2026-12-24 (PRD): Carry-over is a query, not a nightly job.
- 2026-12-24 (PRD): Default start date 31 Dec 2026, default timezone Africa/Lagos, default reminder hour 07:00.
- 2026-12-25 (Owner): Discard `C:\Users\DELL\Downloads\AGENTS.md` (Jira agent team workflow) for this project. The owner will provide another one. Follow `AGENT-CONFIG.md` for now.
- 2026-12-25 (Owner): Build the project directly in `C:\Users\DELL\OneDrive\Cloud Backup\DAYTASKK`.
- 2026-12-25 (Owner): Create the Neon database and fill the database URLs myself. First admin email: `kinetix.technologies.web@gmail.com`.
- 2026-12-25 (Owner): Build all nine steps in order without stopping for approval after each step.
- 2026-12-25 (Owner): Run `git init` and commit after each passing step. The owner will create the GitHub repo later and give the link to push to.

## 12. Open Questions
1. `RESEND_API_KEY` and `EMAIL_FROM` have not been provided yet. Ask the owner for them when building Step 8 (Email). Until then the app will read them from `.env` only.

## 13. Known Issues
None yet. Nothing has been built.

## 14. Change Log

### 2026-12-25 Step 1: Scaffold
- What changed: Created the npm workspace root (`shared`, `server`, `client`), strict TypeScript, ESLint flat config, React/Vite client with Tailwind v4 brand tokens and @fontsource fonts, basic Express server with `/api/health`, landing page, and copied the brand files and `roadmap.json` from the build kit.
- Files touched: `package.json`, `package-lock.json`, `.gitignore`, `tsconfig.base.json`, `eslint.config.js`, `shared/*`, `server/package.json`, `server/tsconfig.json`, `server/src/index.ts`, `server/src/app.ts`, `server/prisma/roadmap.json`, `client/*` (package, tsconfig, vite config, index.html, src), `client/public/brand/*`, `PROJECT.md`.
- Approved by owner: yes (2026-12-25, build all nine steps)

### 2026-12-25 Step 2: Database
- What changed: Prisma 7 schema with `@prisma/adapter-neon`, migration `20261225162302_init`, `roadmap.json` seeded with 315 tasks, first admin user created with email `kinetix.technologies.web@gmail.com`. Check: 315 roadmap tasks exist in database.
- Files touched: `server/prisma/schema.prisma`, `server/prisma.config.ts`, `server/prisma/migrations/`, `server/src/lib/env.ts`, `server/src/lib/prisma.ts`, `server/prisma/seed.ts`, `shared/src/index.ts` (constants).
- Approved by owner: yes (2026-12-25, build all nine steps)

### 2026-12-25 Discarded AGENTS.md
- What changed: Recorded owner decision to discard `AGENTS.md` (Jira agent team) and removed it from Open Questions. Owner will provide another rulebook.
- Files touched: `PROJECT.md`
- Approved by owner: not needed (PROJECT.md update only)

### 2026-12-25 Created PROJECT.md
- What changed: Read the rulebook, PRD and build kit contents; wrote this project record with the plan, open questions and proposed build order. No code or files were created in the project other than this file.
- Files touched: `PROJECT.md`
- Approved by owner: not needed (allowed by Rule 3)
