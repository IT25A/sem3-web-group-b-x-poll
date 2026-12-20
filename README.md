# x-poll

Live polls for lectures and workshops: moderators build polls with 13 question types, start a
session, participants join with a short code, vote live, and the results are shown to everybody.
Group project for the module "Webprogrammierung" (mono-repo: web app and API in one SvelteKit project).

## Stack

- SvelteKit 3 (Svelte 5 with runes, TypeScript), `adapter-node`
- PostgreSQL via `pg` and plain SQL (migrations in `migrations/`, run with `npm run migrate`)
- Better Auth with OIDC (stateless mode); the account is created on the first login
- Valibot for validation, shared by browser and server (`src/lib/question-types.ts`)
- Live updates with Server-Sent Events (`src/lib/server/live/`), live state in memory (one instance)

## Getting started

```sh
cp .env.example .env     # DATABASE_URL, OIDC settings
docker compose up -d     # PostgreSQL
npm install
npm run migrate
npm run dev
```

| Script                  | Purpose                                |
| ----------------------- | -------------------------------------- |
| `npm run check`         | type and Svelte checks                 |
| `npm run lint`          | Prettier check                         |
| `npm test`              | unit tests (Node test runner)          |
| `npm run test:coverage` | unit tests with a line coverage report |
| `npm run build`         | production build                       |

## Architecture

SvelteKit renders the first page on the server (SSR). After that the browser takes over
(hydration) and the app behaves as a single page application: links are handled by the client
side router, and no full page load happens when moving between pages.

Where data goes through which channel:

1. **Page data on navigation** is loaded in `load` functions.
2. **The live flow** (login, joining, voting, moderating, starting a session) uses form actions
   and page routes, because it is tied to the page and to Server-Sent Events.
3. **Managing data** (create, change, delete and query polls and sessions) is done by the browser
   with `fetch` against the REST API under `/api`. It uses HTTP verbs and status codes and
   answers JSON.

### Pages

| Route                     | Purpose                                     |
| ------------------------- | ------------------------------------------- |
| `/`                       | start page, join with a code                |
| `/login`                  | sign in with OIDC                           |
| `/dashboard`              | polls and sessions of the user              |
| `/polls/new`              | create a poll                               |
| `/polls/[id]/edit`        | poll editor (all question types, solutions) |
| `/polls/archive`          | archived polls, restore                     |
| `/sessions`               | all sessions with filters and pages         |
| `/sessions/[id]/moderate` | moderator view of a running session         |
| `/sessions/[id]/present`  | presentation view (code, QR code, results)  |
| `/sessions/[id]/results`  | results of a session                        |
| `/s/[code]`               | participant view (vote, results, solution)  |
| `/admin/users`            | admin: all users, search, delete            |
| `/admin/polls`            | admin: all polls, search, filter, delete    |
| `/impressum`              | legal notice                                |

Development pages (only while developing): `/seed-polls`, `/colors`.

### REST API

All endpoints need a login (`401` otherwise) and answer errors as
`{ "error": { "code", "message", "issues"? } }`. Lists are paged with `page` and `limit`
(default 20, at most 100) and answer `{ items, total, page, limit }`.

| Method and path                   | Purpose                                          | Success | Used by                                     |
| --------------------------------- | ------------------------------------------------ | ------- | ------------------------------------------- |
| `GET /api/polls`                  | list polls (`q`, `role`, `archived`, paging)     | 200     | `/sessions` (poll filter), `/polls/archive` |
| `POST /api/polls`                 | create a poll                                    | 201     | `/polls/new`                                |
| `GET /api/polls/[id]`             | read a poll with questions                       | 200     | editor ("reload")                           |
| `PUT /api/polls/[id]`             | save the whole poll                              | 200     | editor ("save")                             |
| `PATCH /api/polls/[id]`           | archive or restore (`{ archived }`)              | 200     | editor, `/polls/archive`                    |
| `DELETE /api/polls/[id]`          | delete a poll (owner, no sessions)               | 204     | editor                                      |
| `POST /api/polls/[id]/duplicates` | copy a poll                                      | 201     | editor                                      |
| `GET /api/sessions`               | list sessions (`status`, `poll_id`, `q`, paging) | 200     | `/sessions`                                 |
| `PATCH /api/sessions/[id]`        | end a session (`{ ended: true }`)                | 200     | `/sessions`                                 |
| `GET /api/admin/users`            | admin: list all users (`q`, paging)              | 200     | `/admin/users`                              |
| `DELETE /api/admin/users/[id]`    | admin: delete a user with their polls            | 204     | `/admin/users`                              |
| `GET /api/admin/polls`            | admin: list all polls (`q`, `status`, paging)    | 200     | `/admin/polls`                              |
| `DELETE /api/admin/polls/[id]`    | admin: delete any poll with its sessions         | 204     | `/admin/polls`                              |

Status codes: `400` bad request, `401` not signed in, `403` no permission, `404` not found
(also when the user has no access), `409` conflict, `422` validation failed.

- **Roles:** `owner`, `editor` and `viewer` per poll. Only owners may delete, viewers cannot change.
- **Admins:** members of the OIDC group in `ADMIN_GROUP` may use `/api/admin/*` (`403` for
  everyone else). Deleting your own account answers `409`.
- **Optimistic locking:** `PUT` carries `expected_updated_at`; a poll saved by somebody else
  meanwhile answers `409` (`conflict`).
- **Locked polls:** once a poll has sessions, only texts, correct options and solutions can
  change; changing the structure answers `409` (`locked`).

`/health` is a status check for the hosting platform (database reachable) and not part of the API.

### Authentication

Login goes through an OIDC identity provider (Better Auth, stateless mode, routes under
`/api/auth`). A user is created in the database on the first login, so there is no separate
registration. `hooks.server.ts` puts the user into `event.locals`; protected pages redirect to
the login, API routes answer `401`.

### Browser storage

- **Unsaved editor draft:** `localStorage` key `x-poll:draft:<pollId>` (`src/lib/editor-storage.ts`).
  Written shortly after each change, removed after saving; on the next visit the editor offers
  to restore or discard it.
- **Color theme:** `localStorage` key `x-poll:theme` with `light`, `dark` (no entry means "system");
  applied before the first paint by a small script in `src/app.html` (`src/lib/theme.ts`).

## Code layout

```
migrations/                 SQL migrations
src/lib/                    code for browser and server (validation, editor draft, API client, theme)
src/lib/components/         Svelte components (editor, preview, results, theme toggle)
src/lib/server/             server only: database queries, live state, auth, API helpers
src/routes/                 pages, form actions and the REST API (src/routes/api)
```

## Tests

`npm test` runs the tests with the Node test runner, no database or browser needed:

- pure logic: validation of questions and answers, editor draft, draft storage, theme, chart bins
- API helpers (`api()` error mapping, auth checks, parameters, JSON bodies) and the API client
- live sessions: state of a running session, Server-Sent Events hub, voter cookie
- admin queries and the admin endpoints, called like SvelteKit calls them

`src/test/setup.ts` is loaded first: it replaces `$app/env/private` with test values and the
PostgreSQL pool with a fake (`src/test/fake-db.ts`) that records the SQL and returns the rows a
test gives it. `npm run test:coverage` prints the line coverage of all loaded files. Counting
every TypeScript file in `src` (untested ones as 0 %), about 57 % of the lines are covered;
Svelte components are not measured.

## Code style

Prettier (tabs, single quotes, no trailing commas, line width 100). Public functions have doc
comments; code, comments and the user interface are English.
