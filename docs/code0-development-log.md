# Code0 Development Log

Fill this in only with things you really did. Delete any unused activity.

How to start: install the extension, open this folder in VS Code, sign in, ask your question,
check the answer against the code or a test, then commit your change.

## Suggested places to use Code0

| Area | Try asking | Then verify yourself |
|---|---|---|
| Carry-forward (`services/carryForwardService.js`) | "Trace what happens to an incident when a new handover is created." | Watch `currentHandover` and `previousHandovers` change in MongoDB Compass, and run `npm test` |
| Authentication (`middleware/authMiddleware.js`, `context/AuthContext.jsx`) | "Explain the login to protected request flow." | Send a request with a changed token and expect 401 |
| Impact analysis (incident statuses) | "What would be affected if I add a status called Mitigated?" | Search the code for each status name and compare |
| A missing feature, such as deleting a draft | "Plan this change before writing code." | Write a test, check carried items are not lost |
| Tests (`server/tests/api.test.js`) | "Which handover edge cases are not tested?" | Add one test and see it fail, then pass |

## Activity 1: Backend Authentication and Security Review

**Problem:**
I wanted to understand the existing authentication and security implementation, including registration, login, password hashing, JWT validation, middleware, role-based access and company membership.

**Code0 assistance (my prompt and its answer):**
I asked Code0 to inspect the authentication and security implementation, identify potential vulnerabilities, explain relevant files and distinguish confirmed issues from improvement suggestions.

**My verification and changes:**
I reviewed the findings and examined the repository scope reported by Code0. This initial review was against the public GitHub repository at an earlier commit, not my final local checkout. I treated its findings as recommendations requiring further verification.

**Outcome:**
Identified potential improvements involving JWT secret validation, password policy, login timing differences, token storage and rate limiting. No source files were modified during this review.

**Date:**
25 December 2026

## Activity 2: No-Drop Handover Gate and Automatic Carry-Forward Review

**Problem:**
I wanted to understand how OpsHandoff prevents unresolved incidents and incomplete tasks from being lost during shift handovers.

**Code0 assistance:**
I asked Code0 to trace handover readiness validation, unresolved incident and incomplete task detection, automatic carry-forward, individual item acceptance, clarification and duplicate prevention.

**My verification and changes:**
I reviewed the identified backend services, controllers, models and tests. I independently ran the backend test suite to verify carry-forward, handover consistency, concurrent operations and related workflows.

**Outcome:**
Understood how the backend enforces the No-Drop Handover Gate, preserves original work item IDs and maintains handover history. The backend test suite passed 76 tests at this stage. No source files were modified during the initial review.

**Date:**

## Activity 3:  Multi-Tenant Security Review and Archived Department Fix

**Problem:**
I wanted to verify that company and department boundaries, membership roles and archived department restrictions were enforced by the backend.

**Code0 assistance:**
I asked Code0 to review workspace authorization, tenant-scoped queries, role checks, active membership validation and work item update permissions. Code0 identified that existing incidents and tasks could still be updated after their department was archived.

My verification and changes:

I asked Code0 to add regression tests for archived-department incident and task updates. I ran the security tests, observed both new tests fail with HTTP 200 instead of the expected HTTP 403, and then asked Code0 to implement a narrowly scoped backend fix.

The fix added an active-department check before updating a work item. I reran the security tests and then the complete backend test suite.

Outcome:

Both regression tests passed after the fix. The complete backend suite passed 78 tests with 0 failures. A Playwright end-to-end test also passed on a subsequent successful rerun.

Date: 25 December 2026

**My verification and changes:**

**Outcome:**

**Date:**
