# Verification report, 25 December 2026

## Results
- Backend tests: 76/76 passed (MongoDB 9.0.9, standalone)
- Browser end-to-end: 1/1 passed (Chromium 1243, not the build Playwright pins)
- Frontend production build: passed, with a chunk-size warning (>500 kB)
- Backend syntax check: 0 lines of errors
- npm ci: succeeded for server and client (output of failures: none)
- npm audit:
- server: found 0 vulnerabilities
- client: found 0 vulnerabilities
- e2e: found 0 vulnerabilities

## Not done or not tested
- Official Night Desk: NOT integrated. No official source files were supplied. The blue owl is still in place.
- No separate frontend component tests exist; none were added.
- Migration was exercised only by its automated tests, not on your data.
- Security review by hand covered access, workspace, auth, invitation and join-request code only; the rest relies on the existing tests.
- Screenshots were not deliberately refreshed. Not run on Windows.

## Changes
No application code was changed: no test failed and the reviewed code showed no defect. This file was added.

## Windows PowerShell
Needs Node.js and a running MongoDB. Back up first: mongodump --uri="<your URI>" --out=backup
    npm install --prefix server
    npm install --prefix client
    Copy-Item server\.env.example server\.env   # only if you have no .env; then edit it
    npm run dev --prefix server                 # terminal 1
    npm run dev --prefix client                 # terminal 2
    npm test                                    # backend tests
    npm run build
    npm run test:e2e:install
    npm run test:e2e
See README.md for migration steps.

## Sign-in owl update (replaces the earlier note about the blue owl)
An original tawny barn owl, not the Night Desk component.
- Changed: client/src/components/auth/{owl3d.js, OwlFallback.jsx, auth.css, useAuthForm.js}, screenshots/owl-*.png
- Head rig: neck pivot > head > face, beak, eyes. Body and perch are separate and static.
- Eyelids: upper and lower spherical caps rotating over each eyeball; they overlap when shut.
- Pointer: offset from the scene, scaled per side, clamped to -1..1, mapped to about 40 degrees yaw and 20 pitch, with frame-rate independent damping.
- Checked in Chromium (software WebGL): head left/right/up/down/diagonal/return, password closes lids despite mouse movement, wrong-password message, real login (200), no mobile overflow.
- Not checked: blink timing, button hover, success animation by eye, reduced motion, real touch device, WebGL failure fallback, lids reopening after blur as a separate step.

## Desk, lamp and background update
- Changed: client/src/components/auth/{owl3d.js, auth.css}; authentication screenshots (01, 11-15, 23, 25-27). Old owl-*.png removed.
- Added a 3D desk and lamp whose light rises after confirmed sign-in. Background is graphite. Head rotation and eyelid code unchanged; camera reframed.
- The requested white-owl recolour was not made. The owl remains the original tawny barn owl.
