# Architecture

## Tenancy and isolation

`middleware/authMiddleware.js` identifies the user. `middleware/workspace.js` then loads that user's
membership for the requested company and builds `req.ws.scope()`:

```
{ companyId }                               Company Admin
{ companyId, departmentId: { $in: [...] } } everyone else
```

Every query, count, aggregation and carry-forward on company records includes it, so another
company's or department's record is a plain 404. `companyId` and `departmentId` are set by the server;
a department named by the browser is accepted only if the membership allows it.

```
Company 1─* Department
User 1─* Membership *─1 Company        (role and departments live here)
Invitation, JoinRequest ─> Company
Incident, Task, Handover, Activity ─> Company + Department
```

The No-Drop rules are in `services/readinessService.js`; live figures in `services/gateService.js`.
The role table is in the README and `services/accessService.js`.

## Request flow

1. A React page calls `useApi` (reads) or `http` (writes) from `client/src/services/api.js`.
2. The Axios interceptor adds the JWT.
3. Express matches a route, `protect` checks the token, `validateBody` checks and whitelists input.
4. The controller applies permission rules and calls Mongoose (through services where logic is shared).
5. Errors are thrown and handled in one place, `errorMiddleware.js` (Express 5 catches async errors).

## Authentication

Register/login returns a JWT (8 hours) holding the user id. The client stores it and calls
`/api/auth/me` on refresh. `AuthContext` shares the user; `ProtectedRoute` guards pages.
The server never trusts the client: every private route runs `protect`.

## Relationships

```
User 1─* Handover (createdBy, incomingEngineer)
Incident / Task ─ currentHandover (one), previousHandovers (many)
Activity ─ actor, relatedEntityType, relatedEntityId
```

A handover stores no list of items. `services/membershipService.js` finds the items whose
`currentHandover` or `previousHandovers` include it, and the API returns them as
`incidents` and `tasks`. There is therefore only one record of the relationship.

## Carry-forward (`server/services/carryForwardService.js`)

Runs when a draft is created and again when it is submitted.

1. Find unfinished items whose `currentHandover` is a **submitted** handover.
2. Move each with one `updateOne` whose filter still requires the old handover. The same
   write sets the new `currentHandover` and appends the old one to `previousHandovers`.

Why it is safe without transactions:
- A single-document update is atomic on a standalone MongoDB.
- Of two drafts racing for an item, only one filter still matches.
- After a crash each item is either moved or untouched; the next run moves the rest.
- A repeat run matches nothing. Ids never change and nothing is copied.
- A partial unique index allows one draft per engineer per company. Work moves only within one department.

The first version also kept a list on the handover, written separately. Two engineers
creating drafts together could then list the same incident twice.

## Other concurrency rules

| Situation | Protection |
|---|---|
| Linking a free item | Conditional update on `currentHandover: null` |
| Edit, link and submit on one draft | In-process lock per handover (`utils/lock.js`) |
| Failed draft edit | Claims made by that request are released |
| Two edits to one item | Mongoose optimistic concurrency, HTTP 409 |
| Delete | One conditional delete |

## Security

Helmet headers, CORS limited to `CLIENT_URL`, rate limits on login, registration and
password change, input whitelisting, bcrypt, 8-hour JWTs that stop working after a
password change.

## Handover permissions

| Action | Who |
|---|---|
| See a draft, edit, submit | Its author, within their department |
| Acknowledge, ask, accept items | The assigned incoming engineer |
| Comment | Author or incoming engineer |
| Delete incident or task | Creator, manager or admin, and only if not in a submitted handover |
