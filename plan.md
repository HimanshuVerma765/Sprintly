# Sprintly — Implementation Plan (plan.md)

> **HOW** to build it. Architecture, decisions, sequencing.
> Build in the phase order below; each phase ends at a verifiable checkpoint.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              Browser (React)                               │
│  Login/Signup │ Board (DnD) │ Dashboard │ Project Settings │ Import        │
│               │             │           │                  │               │
│  TanStack Query (cache + optimistic updates)                               │
│  Socket.io Client (real-time board sync + presence)                        │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │ HTTP (API routes) + WebSocket (Socket.io)
┌──────────────────────────────▼──────────────────────────────────────────────┐
│                     Next.js Server (App Router)                            │
│                                                                            │
│  src/middleware.ts ── NextAuth session verification on protected routes     │
│                                                                            │
│  app/api/** ── Route Handlers                                              │
│    • Zod validation → Auth check → Permission check → Business logic       │
│    • Prisma ORM for all DB operations                                      │
│    • Socket.io emit on mutations (broadcast to board room)                 │
│                                                                            │
│  src/server.ts ── Custom server (Next.js + Socket.io on same port)         │
└──────────────────────────────┬──────────────────────────────────────────────┘
                               │ Prisma Client (connection pooling)
┌──────────────────────────────▼──────────────────────────────────────────────┐
│                     PostgreSQL (Neon Serverless)                            │
│  organizations │ users │ projects │ project_members │ boards │ columns     │
│  tasks │ task_assignees │ labels │ task_labels │ comments │ activity_log   │
│  notifications                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Principles

- **Frontend**: Client components only where interactive (board, forms, filters). Data pages use server components where possible. TanStack Query manages server state with optimistic updates for drag & drop.
- **Backend**: `app/api/**/route.ts` route handlers. All DB writes, business rules, WIP enforcement, and permission checks live here. Never trust the client.
- **Middleware**: `src/middleware.ts` verifies NextAuth session on protected matchers (API routes + pages).
- **Real-time**: Socket.io server co-hosted with Next.js. Rooms scoped to `board:{boardId}`. Mutations emit events → clients invalidate TanStack Query cache.
- **Database**: PostgreSQL via Prisma. Transactions for multi-step writes. Connection pooling via Neon's serverless driver.

---

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| **Auth** | NextAuth.js v5 (Credentials provider, JWT strategy) | App Router native, handles session/cookies, extensible |
| **Database** | PostgreSQL + Prisma ORM | Relational data (joins everywhere), type-safe queries, migrations |
| **Real-time** | Socket.io (custom server) | Most mature WebSocket lib, rooms, reconnection, fallback |
| **Data fetching** | TanStack Query v5 | Cache, optimistic updates, refetch-on-focus, stale-while-revalidate |
| **DnD** | @dnd-kit (pointer collision) | Accessible, performant, pointer-based collision for empty columns |
| **Validation** | Zod (shared schemas) | Runtime + TypeScript inference, same schema client/server |
| **Styling** | Tailwind CSS | Rapid iteration, design tokens, dark mode built-in |
| **Charts** | Recharts | Declarative, responsive, good React integration |
| **Passwords** | bcryptjs | Edge-compatible, proven |
| **Testing** | Vitest + React Testing Library | Fast, ESM-native, compatible with Next.js |

### API Pattern (every route handler)

```
1. Parse + validate body/params with Zod → 400 if invalid
2. Get session via NextAuth → 401 if missing
3. Resolve user's role on the project → 403 if insufficient
4. Execute business logic (within Prisma transaction if multi-step)
5. Emit Socket.io event if mutation
6. Return { ok: true, data } or { ok: false, error } with correct status
```

### Move/Reorder Logic

- `PATCH /api/.../tasks/move` receives `{ taskId, targetColumnId, targetPosition }`.
- Server: validate → check auth → check role → check WIP (count tasks in target column vs. limit) → update task's `column_id` and `position` → reindex affected columns → log activity → emit socket event.
- Optimistic UI: client updates immediately, rolls back on 409/403 with shake + toast.

### Undo/Redo

- Client maintains a history stack of moves: `{ taskId, fromColumnId, fromPosition, toColumnId, toPosition }`.
- Undo replays the inverse move via the move API.
- Stack capped at 10. Cleared on page reload.

### Notifications

- Every mutation writes to `activity_log`.
- Relevant users get a `notification` record (e.g., task assignees, project managers).
- Socket.io emits `notification:new` to specific user rooms.
- Bell component polls + listens for socket events.

---

## Dependencies

```
# Core
next react react-dom typescript @types/react @types/node

# Database
prisma @prisma/client

# Auth
next-auth@beta bcryptjs @types/bcryptjs

# Real-time
socket.io socket.io-client

# Data fetching
@tanstack/react-query

# Drag & Drop
@dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities

# Validation
zod

# Charts
recharts

# UI utilities
clsx tailwind-merge lucide-react

# CSV parsing
papaparse @types/papaparse

# Testing
vitest @testing-library/react @testing-library/jest-dom
```

---

## Environment Variables (.env.local)

```env
# Database
DATABASE_URL="postgresql://user:pass@host/dbname?sslmode=require"

# NextAuth
NEXTAUTH_SECRET="generate-a-random-32+-char-string"
NEXTAUTH_URL="http://localhost:3000"

# Socket.io (client-side, same origin)
NEXT_PUBLIC_SOCKET_URL="http://localhost:3000"
```

---

## Build Phases (order matters)

### Phase 0 — Project Setup & Foundation
Scaffold Next.js, install deps, configure Tailwind/Prisma/NextAuth, define the full Prisma schema, seed the database with org/users/sample project.
**Checkpoint**: App runs on localhost. `prisma studio` shows seeded data. Login page renders.

### Phase 1 — Auth & Route Protection
NextAuth credentials provider, signup/login/logout, middleware protecting all `/api/*` and `/(protected)/*` routes.
**Checkpoint**: Unauthenticated `GET /api/projects` → 401. Login creates session. Logout clears it. Signup creates user.

### Phase 2 — Project & Board CRUD
Project list, create project, board list, create board, column management. Per-project role resolution.
**Checkpoint**: Manager can create project + board + columns. Users see only projects they're members of.

### Phase 3 — Tasks & Board UI (Read + Create)
Task list API, board page with columns and cards, task creation, the full card UI (priority, assignees, labels, due date).
**Checkpoint**: Board renders with columns. Manager can create tasks. Cards display all fields.

### Phase 4 — Drag & Drop + WIP + Permissions
DnD with @dnd-kit, move API with WIP enforcement and role checks, optimistic updates, shake/toast on rejection.
**Checkpoint**: Cards drag between columns. WIP limit → 409 + shake. Viewer can't move. Dev/QA can move but can't create/edit/delete.

### Phase 5 — Task Edit/Delete + Comments + Activity
Edit modal (content only, no status), delete, comments CRUD, activity logging on all mutations.
**Checkpoint**: Manager edits/deletes tasks. Status is read-only in edit form. Comments work. Activity logged.

### Phase 6 — CSV Import & Data Cleaning
CSV upload flow, cleaning pipeline, column mapping UI, preview + confirm, import execution.
**Checkpoint**: CSV upload → clean → preview → confirm → tasks appear on board. Unit tests pass for cleaner.

### Phase 7 — Filters, Undo/Redo, Notifications
Client-side filters (AND logic, hide-only), undo/redo stack, notification bell + toasts.
**Checkpoint**: Filters don't affect WIP/counts. 3 undo steps restore board. Assignment triggers notification.

### Phase 8 — Dashboard & Analytics
Stats API, charts (recharts), activity feed, project-level dashboard page.
**Checkpoint**: Dashboard shows tasks by status, priority, assignee. Activity feed is accurate.

### Phase 9 — Real-Time & Presence
Socket.io server, board room subscriptions, live sync, presence indicators, mid-drag protection.
**Checkpoint**: Two browser sessions see each other's moves instantly. Presence avatars show.

### Phase 10 — Polish & Responsive
Dark/light theme, responsive layout (<900px), loading skeletons, empty/error states, animations, typography pass.
**Checkpoint**: All acceptance criteria in spec.md §9 pass. App looks production-ready.

---

## Task Dependencies (do not reorder across these)

```
Phase 0 (setup) → Phase 1 (auth) → Phase 2 (projects/boards)
                                          ↓
                                    Phase 3 (tasks/board UI)
                                          ↓
                                    Phase 4 (DnD + WIP + permissions)
                                          ↓
                              ┌───────────┼───────────┐
                              ↓           ↓           ↓
                        Phase 5       Phase 6     Phase 7
                     (edit/comments) (CSV import) (filters/undo/notifs)
                              ↓           ↓           ↓
                              └───────────┼───────────┘
                                          ↓
                                    Phase 8 (dashboard)
                                          ↓
                                    Phase 9 (real-time)
                                          ↓
                                    Phase 10 (polish)
```

---

## Testing Strategy

| Phase | What to test |
|---|---|
| Phase 0 | DB connection, seed data integrity |
| Phase 1 | Auth endpoints: 401 without session, login/signup/logout flow |
| Phase 2 | Role resolution, project access control |
| Phase 4 | WIP enforcement (move to full column → 409), role-based move restrictions |
| Phase 6 | `csv-cleaner.ts` unit tests (exact counts, edge cases) |
| Phase 7 | Filter independence from WIP, undo/redo state restoration |
| Phase 9 | Two-session sync within ~1s |
| Phase 10 | Responsive breakpoints, theme toggle no-flash |
