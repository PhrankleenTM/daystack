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
- Stage: Planning
- Last updated: 2026-12-25
- Last completed step: Step 1 Scaffold. npm workspaces (`shared`, `server`, `client`), TypeScript strict, ESLint, Tailwind brand tokens and fonts, brand logo files. Check passed: `npm run dev` starts the Express server on port 4000 and Vite on port 5173 (5174 when 5173 is busy), `/api/health` returns `{"status":"ok"}`.
- Currently working on: Step 2 (Database).

## 3. Next Steps
1. Owner answers the Open Questions and approves the plan.
2. Build in the PRD order, one approved step at a time:
   1. Scaffold: npm workspaces, TypeScript strict, lint, brand tokens, fonts, logo. Check: `npm run dev` starts both apps.
   2. Database: Prisma 7 schema with `@prisma/adapter-neon`, migration, idempotent seed from `roadmap.json`. Check: 315 tasks exist after seeding twice.
   3. Auth: Better Auth with Prisma adapter and admin plugin; sign up, email verification, sign in, password reset, roles, route guards. Check: a user gets 403 on admin routes.
   4. Scheduling services: pure functions with tests. Check: default dates match the seed and no task lands on a Sunday.
   5. Today screen with onboarding, check, skip, note, reschedule.
   6. Calendar, progress, settings.
   7. Admin roadmap and users.
   8. Email: templates, hourly job route, unsubscribe, GitHub Actions workflow.
   9. Polish: loading, empty and error states, mobile, keyboard, CI, README, deploy notes.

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
```

## 6. Features
| Feature | Status (Not started / In progress / Done) | Where it lives |
|---------|------------------------------------------|----------------|
| Landing page, sign up, sign in, password reset | Not started | `client/src/pages` |
| Onboarding (start date, timezone, reminder hour, reminders on/off) | Not started | `client/src/pages` |
| Today checklist with carry-over, check, skip, note, reschedule | Not started | `client/src/pages` |
| Calendar (done, missed, rest, upcoming days) | Not started | `client/src/pages` |
| Progress and streaks (current, best, by phase) | Not started | `client/src/pages` |
| Settings (name, timezone, reminder, reschedule, password, delete account) | Not started | `client/src/pages` |
| Admin roadmap (search, add, edit, delete/archive, reorder) | Not started | `client/src/pages` |
| Admin users (list, role change, ban/unban, send test email) | Not started | `client/src/pages` |
| Daily email reminder job and unsubscribe | Not started | `server/src/jobs`, `server/src/emails` |
| 315-task DevOps roadmap seed | Not started | `server/prisma/roadmap.json` (in build kit, not copied yet) |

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

### 2026-12-25 Discarded AGENTS.md
- What changed: Recorded owner decision to discard `AGENTS.md` (Jira agent team) and removed it from Open Questions. Owner will provide another rulebook.
- Files touched: `PROJECT.md`
- Approved by owner: not needed (PROJECT.md update only)

### 2026-12-25 Created PROJECT.md
- What changed: Read the rulebook, PRD and build kit contents; wrote this project record with the plan, open questions and proposed build order. No code or files were created in the project other than this file.
- Files touched: `PROJECT.md`
- Approved by owner: not needed (allowed by Rule 3)
