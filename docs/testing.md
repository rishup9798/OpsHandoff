# Testing

Earlier sections record earlier versions; the test counts there are historical.

Run on 24 December 2026 on Linux with Node 22.12.0 (the minimum supported), npm 10.9.9,
MongoDB 7.0 (standalone) and headless Chromium. The root commands were run from PowerShell 7.4 on Linux.

## API tests (`npm test`): 31 passed, 0 failed

| File | Covers |
|---|---|
| `server/tests/api.test.js` | Registration, login, protected routes, incident and task updates, handover lifecycle, acknowledgement, clarification, carry-forward, delete rules, dashboard counts, errors, activity log |
| `server/tests/consistency.test.js` | Two engineers racing for one incident and for one task (8 rounds each), recovery from a simulated crash, repeat runs, link race, another engineer's draft, rollback of a failed edit, submit twice and edit during submit, concurrent replies, security headers, bad and expired tokens, password change, empty updates, login limit, time-zone boundary, filters and pagination |

## Browser workflow (`npm run test:e2e`): 1 test, passed

`e2e/tests/handover.spec.js`: engineer A creates a critical incident, two tasks and a handover and
submits it; engineer B asks for clarification; A replies; B acknowledges and creates the next
handover; unfinished work keeps its id and carries forward, finished work does not, and the
dashboard matches. Its own database (name must end in `_test`) is emptied before each run.

## Further browser checks (scripted, not in the repository): passed

Date range buttons, sidebar hide/show and nested menu, Ctrl+K search, Ctrl+, shortcut, copy report,
profile name, password change, delete a task, mobile menu and logout, no horizontal page scroll at
390px on 8 pages, no browser console errors.

## Also run

`install:all`, `seed`, `build`, `server` and `client` from a fresh extract; every page reachable by a
link was opened with no failed API call or console error; `npm ci --os=win32 --cpu=x64` installed
both lockfiles.

## Redesign check

After moving to the supplied components: the 31 API tests passed, the browser workflow passed twice,
the production build succeeded, chart tooltips and dashboard card links worked, task and service
names containing HTML were shown as text, and there was no horizontal scroll at 1024, 900 or 390px.
A fresh extract of the ZIP then passed install, API tests, build and the browser workflow on Node
22.12.0. The PowerShell run was not repeated.

## Sign-in screen (25 December 2026, headless Chromium with software WebGL)

Passed: 3D owl renders; password masked; no typed value in the owl's markup; show/hide password;
wrong password and unknown email give the same message and the email is kept; one request while
loading; no success message before the server answers; redirect after success, including back to
the protected page first requested; keyboard-only sign-in; reduced motion; no WebGL; owl script
failing to load; registration; no sideways scroll at 820, 390 and 320px.

Not tested: a real graphics card, a real phone keyboard, screen readers, Firefox, Safari.

## Companies, departments and No-Drop (25 December 2026)

`npm test`, on a standalone MongoDB:
- `tenancy.test.js`: registration and its cleanup; cross-company read, update, delete, search,
  dashboard, activity, linking and assignment; department and role limits; company switching;
  invitations (hash only, duplicate, wrong email, tampered role, reuse, expiry, revoke, issuer
  limits); join requests; the No-Drop score, blockers, concurrent submit, item acceptance and
  carry-forward boundaries.
- `migration.test.js`: dry run, apply, repeat, ids, hashes and dates preserved.
- `api.test.js`, `consistency.test.js`: the earlier tests with the same assertions. Their setup now
  puts users in one test company and gives sample items an owner, notes and next action, which the
  gate requires.

Browser test: company registration, invitations, blocked submission, fixes, submit, item question,
reply, acknowledgement, carry-forward, a second company seeing nothing, join request approval as
Viewer, and no sideways scroll at 390px.

Not tested: Department Manager screens in the browser, the workspace selector with two companies in
the browser (the server side is tested), screen readers, other browsers, real devices, Atlas.

## Security fixes (25 December 2026)

`security.test.js` was written first and run against the previous release: 10 of its 12 tests failed
there. After the fixes `npm test` gave 76 passed, 0 failed, three runs in a row. Also passed: a
`node --check` of every server file, the production build, the browser workflow, and 22 sign-in checks
in headless Chromium (password masking, wrong password, one request while loading, redirect, reduced
motion, no WebGL, 390/820/320px).

## Not run

- Windows 11 and Windows PowerShell 5.1
- The Chromium download in `test:e2e:install` (blocked by the test machine's network; the browser
  test used an already installed, older Chromium through `CHROMIUM_PATH`)
- macOS, MongoDB Atlas, Firefox, Safari

## Please check by hand

- [ ] Setup and `npm run test:e2e:install` on Windows 11 from a fresh extract
- [ ] Severity, status and pagination controls in the browser
- [ ] Loading and error screens (stop the backend and reload)
- [ ] Keyboard-only use and a screen reader
