# OpsHandoff

**Unresolved work shouldn't disappear when a shift ends.**

A shift handover and incident continuity app for DevOps/SRE teams, built with the MERN stack. Several
companies can use one installation, each with private departments.

> A handover is not complete until every critical unresolved item has a clear next action and the
> incoming engineer has accepted responsibility.

## Problem

Engineers working in shifts often pass on context through chat messages or memory.
Incidents get overlooked, tasks are forgotten and the next person investigates the
same thing again.

## Solution

The outgoing engineer records a structured handover. Unfinished incidents and tasks
move to the next handover automatically, and the incoming engineer acknowledges it
or asks for clarification.

## Features

- **Company workspaces** and **departments**, separated on the server
- Onboarding: company registration, single-use invitations, join requests an admin approves
- Roles: Company Admin, Department Manager, Engineer, Viewer
- **No-Drop Handover Gate**: readiness score, blockers naming the missing field, item-by-item acceptance
- Log in, log out (JWT, bcrypt password hashing, protected routes)
- Dashboard calculated from MongoDB data, with a 7/30/90 day range
- Incidents: severity, status, service, assignee, root-cause notes, resolution, history
- Tasks: priority, status, assignee, due date, overdue marking
- Handovers: draft, edit, submit, search, filter, copy a plain-text report
- **Automatic carry-forward** of unresolved incidents and incomplete tasks
- **Acknowledgement** and clarification comments by the incoming engineer
- Activity timeline, current shift view, handover history, team, profile, password change

## Technology

React, Vite, Tailwind CSS, React Router, Axios, Context API, Lucide icons, Geist fonts, hand-drawn SVG charts ·
Node.js, Express 5, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit · MongoDB with Mongoose · Playwright

## Architecture

```
React pages → Axios service → Express routes → middleware → controllers → services → Mongoose → MongoDB
```

Details, data models and the carry-forward design: [docs/architecture.md](docs/architecture.md).

| Model | Purpose |
|---|---|
| User | name, email, password hash, account status |
| Company | name, size, industry, country, join code, status |
| Department | belongs to one company; name unique within it |
| Membership | one person in one company: role, departments, job title, status |
| Invitation | hashed single-use token, email, role, department, expiry |
| JoinRequest | Pending, Approved, Rejected or Cancelled |
| Handover | shift, engineers, status, acknowledgement, item answers, history |
| Incident, Task | company, department, owner, **next action**, current and previous handovers |
| Activity | who did what, inside which company and department |

## Roles

| Action | Company Admin | Department Manager | Engineer | Viewer |
|---|---|---|---|---|
| See records | all departments | own departments | own department | own department |
| Create and edit incidents, tasks, handovers | yes | yes | yes | no |
| Delete another person's unsubmitted item | yes | yes | no | no |
| Invite | any role | engineers and viewers, own departments | no | no |
| Departments, roles, join requests, company settings | yes | no | no | no |

A job title ("DevOps Engineer", "Engineering Manager") is only a label. Nobody can change their own
role, and there is no platform "super admin".

## Who can receive work

Being assigned work, named as incoming engineer, accepting a handover or joining through an
invitation or request needs all of: an active company, an active department, an active account and an
active membership (Viewers can never own work). An invitation stops working if its company or
department is closed, or if its sender can no longer send it. A manager sees and revokes only
Engineer and Viewer invitations. There is no screen yet to suspend an account or company, or to
archive a department; that is done in the database (`status` field).

## No-Drop Handover Gate

Before submission the server checks every unresolved item in the draft: incidents need title,
service, severity, status, description, progress notes, next action and a responsible engineer;
tasks need title, instructions, priority, status, due date, next action and an assignee. The handover
needs a summary and an incoming engineer who is an active, non-viewer member of that department.

**Score** = information 40% + ownership 25% + next action 25% + incoming engineer 10%. Each part is
the share of its checks that pass. Any failed check blocks submission, and a blocked handover never
shows 100. The gate covers items that are in the handover; urgent items left out raise a warning and
appear in the at-risk list.

After submission the incoming engineer can **Accept** each item or **Ask** about it (a reason is
required). The handover can be acknowledged once no question is open; acknowledging accepts every
remaining item.

## API

`/api/health`, `/api/auth/register`, `/api/auth/register-company`, `/api/auth/login` and
`/api/invitations/preview` are public. Everything else needs `Authorization: Bearer <token>`. If you
belong to several companies, send `X-Company-Id`; the server checks your membership.

| Method and path | Purpose |
|---|---|
| POST `/api/auth/register`, `/register-company`, `/login` | Create a session |
| GET, PATCH `/api/auth/me` · PATCH `/api/auth/password` | Profile and password |
| POST `/api/companies` | An existing account creates a company |
| GET, PATCH `/api/workspace` · POST `/api/workspace/join-code` | Company settings |
| GET, POST `/api/departments` · PATCH `/api/departments/:id` | Departments |
| GET `/api/users` · PATCH `/api/members/:id` | Members, roles, deactivation |
| GET, POST `/api/invitations` · PATCH `/:id/revoke` · POST `/preview`, `/accept` | Invitations |
| POST `/api/join-requests/lookup`, `/api/join-requests` · GET `/mine`, `/` · PATCH `/:id`, `/:id/cancel` | Join requests |
| GET, POST `/api/handovers` · GET, PUT `/:id` · GET `/:id/readiness` | Handovers and the gate |
| PATCH `/api/handovers/:id/submit`, `/acknowledge`, `/clarification`, `/items/:itemId` | Workflow |
| POST `/api/handovers/:id/comments` | Reply |
| GET, POST `/api/incidents`, `/api/tasks` · GET, PATCH, DELETE `/:id` | Work items |
| GET `/api/activities`, `/api/dashboard/stats`, `/api/readiness` | Live views |

## Upgrading a database from the earlier version

Records made before companies existed stay hidden until you assign them. Nothing is deleted.

```bash
mongodump --uri "<your MONGO_URI>" --out backup          # MongoDB Database Tools
npm run migrate -- --company "Acme" --department "DevOps" --admin you@acme.com
npm run migrate -- --company "Acme" --department "DevOps" --admin you@acme.com --apply --backup-confirmed
```

The first command backs up, the second is a dry run, the third applies. It is safe to repeat. It adds
the admin, the people the old records refer to, and anyone listed in `--members a@x.com,b@x.com`.
To restore: `mongorestore --uri "<your MONGO_URI>" --drop backup`. In PowerShell use `npm.cmd` if
`npm` is blocked.

## Folder structure

```
OpsHandoff/
├── client/src/   components, layouts, pages, context, hooks, services, utils, routes
├── server/       config, models, controllers, routes, middleware, services, validators, scripts, tests
├── e2e/          Playwright workflow test
├── docs/         architecture, testing, Code0 log
├── design-references/
└── screenshots/
```

## Setup

### Requirements

- **Node.js 22.12 or newer** and **npm 10 or newer** (check with `node -v` and `npm -v`)
- **MongoDB**, not included: local [Community Server](https://www.mongodb.com/try/download/community) or an Atlas cluster

### Windows 11 (PowerShell)

Extract the ZIP, open the `OpsHandoff` folder (the one with this README) in VS Code and open a terminal.

```powershell
node -v
npm -v
npm run install:all
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Put the printed value in `server/.env` as `JWT_SECRET`. `Copy-Item` overwrites an existing `.env`,
so copy only once.

- If PowerShell says **running scripts is disabled on this system**, type `npm.cmd` instead of `npm`
  (for example `npm.cmd run install:all`). To allow `npm` for your user only:
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- With a local MongoDB installed as a service, `Get-Service MongoDB` should show `Running`.

### macOS and Linux

```bash
npm run install:all
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### Configuration

Edit `server/.env`:

| Variable | Meaning |
|---|---|
| `MONGO_URI` | Local: `mongodb://127.0.0.1:27017/opshandoff`. Atlas: your connection string, with `/opshandoff` before the `?` |
| `JWT_SECRET` | A long random string: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `PORT`, `CLIENT_URL` | API port and allowed frontend address |

`client/.env` holds `VITE_API_URL` (default `http://localhost:5000/api`).

## Run

```bash
npm run server   # terminal 1: http://localhost:5000
npm run client   # terminal 2: http://localhost:5173
```

Optional demo data (clearly labelled, for local use only):

```bash
npm run seed
```

Demo company logins, password `Demo@12345`: `admin@demo.local` (Company Admin), `asha@demo.local`
and `ravi@demo.local` (Engineers), `meera@demo.local` (Manager, Platform), `viewer@demo.local` (Viewer).
`npm run seed -- --reset` **deletes everything** in the configured database first.
Never seed a public deployment with these.

## Test

```bash
npm test                    # API, concurrency, isolation, No-Drop and migration tests
npm run test:e2e:install    # once: installs Playwright and Chromium
npm run test:e2e            # company-to-handover workflow in a real browser
```

`npm run build` creates the production frontend in `client/dist`.

Tests need local MongoDB and use their own databases ending in `_test`, which they empty.
For another MongoDB server set `TEST_MONGO_SERVER` (API tests, server address only) or
`E2E_MONGO_URI` (browser test). Results: [docs/testing.md](docs/testing.md).

## Screenshots

Taken from this app during the browser test.

![Sign in](screenshots/01-login.png)
![Dashboard](screenshots/02-dashboard.png)
![Blocked by the gate](screenshots/16-nodrop-blocked.png)
![Item acceptance](screenshots/17-item-acceptance.png)

## Demo link

Not deployed yet.

## Known limitations

- No email is sent. Invitations are links the inviter copies. Email addresses are **not verified**,
  so treat an invitation link like a password until it is used.
- No password reset, notifications or real-time updates.
- Company creation and joining clean up after a failure but are not database transactions.
- Draft locks work within one server process; several instances would need MongoDB transactions.
- Work cannot be shared or moved between departments, and departments cannot be archived from the UI.
- Company suspension and account suspension exist in the data model but have no screen.
- Admin changes (roles, invitations, departments) are not written to the activity log.
- Item statuses on an old handover show the current state, not a snapshot.
- A reopened incident counts as open for the whole period on the dashboard stream.
- Rate limits are kept in memory and reset on restart.
- The login token is kept in `localStorage`, so an XSS flaw could read it. React escapes user text;
  the dashboard builds HTML as a string and escapes each value by hand.
- Double-sending "create incident/task" or a comment creates two records.
- One draft per engineer per company; drafts cannot be deleted.
- The new-handover form lists at most 100 unlinked incidents and 100 tasks.
- This is a portfolio project. It has had no security audit and claims no compliance.

## Sign-in screen

A night-desk scene with an original 3D owl, built in code with Three.js (no model or image files).
The owl reacts to the form: it reads along while you type your email, covers its eyes while the
password field has focus, and lights the lamp once the server has confirmed the sign-in. The code is
in `client/src/components/auth/`. It receives a state name and a reading position, never field
values. Without WebGL a drawn owl is shown and the form works the same way. Reduced-motion
settings turn off the idle movements. The idea of an owl at a night desk was suggested by
Scrolltide's "Night Desk"; no code or artwork from it is used.

## Design credits

- Dashboard: [Finance Bento](https://21st.dev/@romanvasnev/components/finance-bento) by @romanvasnev (MIT), in `client/src/components/ui/finance-bento.tsx` with OpsHandoff data. Its on-page author badge is not shown.
- Sidebar: [Dashboard Sidebar](https://21st.dev/@arunjdass/components/dashboard-sidebar) by @arunjdass, in `client/src/components/ui/dashboard-sidebar.tsx`; the header and window frame follow its preview.

The two `.tsx` files are compiled by Vite. TypeScript type checking is not set up.

## AI development experience

The initial version of this project was generated with Claude (Anthropic).

**Code0:** _To be written after I have used it. Summarise 3–5 real activities from
[docs/code0-development-log.md](docs/code0-development-log.md) here._
