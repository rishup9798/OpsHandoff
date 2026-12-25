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

## Activity 1: [Actual task]

**Problem:**

**Code0 assistance (my prompt and its answer):**

**My verification and changes:**

**Outcome:**

**Date:**

## Activity 2: [Actual task]

**Problem:**

**Code0 assistance:**

**My verification and changes:**

**Outcome:**

**Date:**

## Activity 3: [Actual task]

**Problem:**

**Code0 assistance:**

**My verification and changes:**

**Outcome:**

**Date:**
