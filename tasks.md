# Sprintly — Task Checklist (tasks.md)

> Work through these in order, top to bottom. Mark `[x]` when done.
> Finish each phase's **CHECKPOINT** before moving on.

---

## Phase 0 — Project Setup & Foundation

- [ ] Scaffold Next.js 15 app (App Router, TypeScript, Tailwind CSS, `src/` directory, `@/*` alias)
- [ ] Install all dependencies (prisma, next-auth, socket.io, tanstack-query, dnd-kit, zod, recharts, bcryptjs, papaparse, lucide-react, clsx, tailwind-merge)
- [ ] Configure `tsconfig.json` (strict mode)
- [ ] Configure Tailwind: custom colors, dark mode (class strategy), design tokens
- [ ] Initialize Prisma: `npx prisma init`, configure `DATABASE_URL` in `.env.local`
- [ ] Define full Prisma schema (`prisma/schema.prisma`):
  - Organization, User, Project, ProjectMember (role enum), Board, Column, Task, TaskAssignee, Label, TaskLabel, Comment, ActivityLog (action enum), Notification
  - All relations, indexes, unique constraints, defaults
- [ ] Push schema to DB: `npx prisma db push`
- [ ] Create seed script (`prisma/seed.ts`):
  - 1 Organization ("Sprintly Org")
  - 5 Users (1 Manager, 2 Developers, 1 QA, 1 Viewer) with bcrypt-hashed passwords
  - 1 Project ("Project Alpha") with all 5 users as members (with roles)
  - 1 Board ("Main Board") with 4 default columns (Backlog, In Progress, Review, Done)
  - WIP limits: In Progress = 5, Review = 3
  - 4 Labels (bug, feature, improvement, tech-debt)
- [ ] Configure seed command in `package.json`
- [ ] Run seed: `npx prisma db seed`
- [ ] Create `src/lib/prisma.ts` (singleton Prisma client)
- [ ] Create `src/lib/api-response.ts` (ok/fail helpers)
- [ ] Create `src/lib/types.ts` (shared TypeScript types)
- [ ] Create `src/lib/validators.ts` (Zod schemas — will grow per phase)
- [ ] Create `.env.local` with DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL
- [ ] Verify: `npm run dev` starts without errors, `npx prisma studio` shows seeded data

**CHECKPOINT**: App runs on localhost. Prisma Studio shows org, 5 users, project, board, 4 columns, labels. No errors in console.

---

## Phase 1 — Auth & Route Protection

- [ ] Create NextAuth config (`src/lib/auth-options.ts`):
  - Credentials provider (email + password → bcrypt verify → return user)
  - JWT strategy with `userId`, `email`, `name`, `orgId` in token
  - Session callback to expose user info
- [ ] Create NextAuth route handler (`app/api/auth/[...nextauth]/route.ts`)
- [ ] Create signup API (`app/api/auth/signup/route.ts`):
  - Zod validation (name, email, password min 8)
  - Check email uniqueness
  - Hash password (bcryptjs, 12 rounds)
  - Create user with org association
  - Return success (client will then login via NextAuth)
- [ ] Create `src/lib/auth.ts` (helper: `getServerSession`, `getCurrentUser`)
- [ ] Create `src/middleware.ts`:
  - Protect all `/api/*` routes (except `/api/auth/*`)
  - Protect `/(protected)/*` pages
  - Redirect unauthenticated page requests to `/login`
  - Return 401 for unauthenticated API requests
- [ ] Create Login page (`app/(auth)/login/page.tsx`):
  - Email + password form
  - "Don't have an account? Sign up" link
  - Error handling (invalid credentials toast)
  - Redirect to `/projects` on success
- [ ] Create Signup page (`app/(auth)/signup/page.tsx`):
  - Name + email + password form
  - No role picker (role assigned per-project by Manager)
  - Auto-login after signup
- [ ] Create root layout (`app/layout.tsx`): providers (NextAuth SessionProvider, TanStack QueryClientProvider), fonts, theme init
- [ ] Create root page (`app/page.tsx`): redirect to `/login` or `/projects` based on session

**CHECKPOINT**: `GET /api/projects` without session → 401. Login with seeded user → session cookie set → redirect to `/projects`. Logout clears session. Signup creates new user.

---

## Phase 2 — Project & Board Infrastructure

- [ ] Create `src/lib/permissions.ts`:
  - `getUserProjectRole(userId, projectId)` → role or null
  - `requireRole(userId, projectId, minRole)` → throws 403
  - `canEdit(role)`, `canMove(role)`, `canView(role)` helpers
- [ ] Create protected layout (`app/(protected)/layout.tsx`): sidebar + top bar shell
- [ ] Create TopBar component: user avatar, org name, notification bell placeholder, theme toggle placeholder
- [ ] Create Sidebar component: project navigation, "New Project" button
- [ ] `GET /api/projects` — list projects where user is a member (with role)
- [ ] `POST /api/projects` — create project (auto-add creator as Manager, create default board + 4 columns)
- [ ] Projects list page (`app/(protected)/projects/page.tsx`)
- [ ] `GET /api/projects/[id]` — project details (with role check: must be member)
- [ ] `GET /api/projects/[id]/members` — list members with roles
- [ ] `POST /api/projects/[id]/members` — add member (Manager only)
- [ ] `PATCH /api/projects/[id]/members/[userId]` — change role (Manager only)
- [ ] `DELETE /api/projects/[id]/members/[userId]` — remove member (Manager only)
- [ ] Project settings page (`app/(protected)/projects/[projectId]/settings/page.tsx`): member management UI
- [ ] `GET /api/projects/[id]/boards` — list boards
- [ ] `POST /api/projects/[id]/boards` — create board with default columns (Manager only)
- [ ] Column management API (`POST/PATCH/DELETE .../columns`) — Manager only
- [ ] `GET /api/users` — list org users (for member/assignee pickers)

**CHECKPOINT**: Manager can create a project (auto-creates board + columns). Non-members can't access project. Manager can invite users and assign roles. Column CRUD works.

---

## Phase 3 — Tasks & Board UI (Read + Create)

- [ ] `GET /api/.../boards/[boardId]/tasks` — list all tasks with assignees, labels, column info
- [ ] `POST /api/.../boards/[boardId]/tasks` — create task (Manager only):
  - Zod validation (title required, priority enum, target column)
  - WIP check on target column
  - Position = end of column
  - Create task + assignee relations + label relations
  - Log `CREATED` activity
- [ ] Board page (`app/(protected)/projects/[projectId]/boards/[boardId]/page.tsx`):
  - Fetch board data (columns + tasks)
  - TanStack Query for data management
  - Render columns with cards
- [ ] Column component: header (name, count, WIP indicator), card list, empty state
- [ ] TaskCard component: title, assignee avatars, priority badge, labels, due date (red if overdue), warning icon
- [ ] Task create modal (Manager only): title, description, priority, labels, assignees, due date, target column
- [ ] Assignee picker (multi-select from project members)
- [ ] Label picker (multi-select from project labels)
- [ ] `GET /api/projects/[id]/labels` — list labels
- [ ] `POST /api/projects/[id]/labels` — create label (Manager only)

**CHECKPOINT**: Board renders with seeded columns. Manager can create tasks with all fields. Cards display priority, assignees, labels, due dates correctly. Non-managers see no create button.

---

## Phase 4 — Drag & Drop + WIP + Permissions

- [ ] Set up @dnd-kit: DndContext, SortableContext per column, pointer collision detection
- [ ] Implement sortable TaskCard (drag handle, drag overlay with card preview)
- [ ] Column as droppable area (accepts drops, highlight on drag-over, empty columns work)
- [ ] `PATCH /api/.../boards/[boardId]/tasks/move`:
  - Input: `{ taskId, targetColumnId, targetPosition }`
  - WIP check: count tasks in target column vs. `wip_limit` (ignore if same column reorder)
  - Role check: Viewer → 403
  - Update task `column_id` and `position`
  - Reindex positions in affected columns (Prisma transaction)
  - Log `MOVED` activity (with from/to column in metadata)
  - Return updated task
- [ ] Optimistic update in TanStack Query: move card instantly in cache
- [ ] Rollback on error: snap card back to original position + shake animation
- [ ] WIP rejection UX: 409 → shake animation on card + toast "WIP limit reached..."
- [ ] Role rejection UX: 403 → toast "You don't have permission..."
- [ ] Viewer restrictions: drag disabled entirely for Viewers, no drag handles shown
- [ ] Dev/QA restrictions: can move/reorder but UI hides create/edit/delete buttons
- [ ] Column WIP visual indicator: color change when at/near limit

**CHECKPOINT**: Cards drag between columns and reorder within. Moving to a full column → 409 + shake + toast. Viewer can't drag. Developer can drag but can't see create/edit buttons. Refresh preserves board state.

---

## Phase 5 — Task Edit/Delete + Comments + Activity

- [ ] `PATCH /api/.../tasks/[taskId]` — edit task (Manager only):
  - Zod `.strict()` — reject `status`, `column_id`, `position` fields
  - Update allowed fields (title, description, priority, assignees, labels, due_date)
  - Detect assignee changes → log `ASSIGNED`/`UNASSIGNED` activity
  - Log `UPDATED` activity
- [ ] `DELETE /api/.../tasks/[taskId]` — delete task (Manager only):
  - Reindex remaining positions in the column
  - Log `DELETED` activity
- [ ] Task detail modal: full view of task with all fields
- [ ] Task edit form (Manager only): all content fields, status shown as read-only pill
- [ ] Delete confirmation dialog
- [ ] `GET /api/tasks/[taskId]/comments` — list comments (newest first)
- [ ] `POST /api/tasks/[taskId]/comments` — add comment (Manager/Dev/QA, not Viewer):
  - Log `COMMENTED` activity
  - Create notifications for task assignees
- [ ] Comment thread UI in task detail modal
- [ ] Activity log UI in task detail modal (who did what, when)

**CHECKPOINT**: Manager can edit task content (status is read-only pill). Manager can delete tasks. All roles except Viewer can comment. Activity log shows accurate history. Assignee changes logged.

---

## Phase 6 — CSV Import & Data Cleaning

- [ ] Create `src/lib/csv-cleaner.ts` (pure function):
  - Parse CSV rows
  - Validate: skip rows without title
  - Deduplicate: flag duplicates by title
  - Parse dates: ISO, DD/MM/YYYY, human-readable
  - Clean assignees: null/""/N/A/TBD → unassigned
  - Validate priority: invalid → MEDIUM
  - Sanitize descriptions: strip HTML/scripts
  - Return `{ cleanedTasks, issues[], stats }`
- [ ] Unit tests for csv-cleaner (`src/lib/__tests__/csv-cleaner.test.ts`):
  - Known CSV input → exact output counts
  - Edge cases: empty file, all-invalid rows, mixed date formats, unicode
  - XSS in descriptions stripped
- [ ] `POST /api/projects/[id]/import` — import endpoint (Manager only):
  - Accept multipart form data (CSV file)
  - Parse with PapaParse
  - Run cleaning pipeline
  - Return preview (cleaned tasks + issues)
- [ ] `POST /api/projects/[id]/import/confirm` — confirm import (Manager only):
  - Accept column mapping (CSV status → board column)
  - Create tasks in mapped columns
  - Store import snapshot for board reset
  - Log `IMPORTED` activity
- [ ] Import page (`app/(protected)/projects/[projectId]/import/page.tsx`):
  - Step 1: Upload CSV file
  - Step 2: Column mapping (map CSV status values to board columns)
  - Step 3: Preview (cleaned tasks, issues found, stats)
  - Step 4: Confirm → tasks created
- [ ] Board reset: `POST /api/.../boards/[boardId]/reset` — re-import from stored snapshot

**CHECKPOINT**: CSV upload → clean → preview → confirm → tasks on board. Cleaner unit tests pass. Reset restores imported state.

---

## Phase 7 — Filters, Undo/Redo, Notifications

- [ ] Filter bar component:
  - Assignee multi-select (from project members)
  - Title search input (300ms debounce)
  - Label multi-select
  - Priority multi-select
  - "Overdue only" toggle
- [ ] Filter logic: AND combination, client-side hide only
- [ ] **Critical**: Ensure WIP counts and column totals use **full** dataset, not filtered
- [ ] `src/hooks/use-undo-redo.ts`:
  - History stack (≥10 entries) of `{ taskId, fromColumnId, fromPosition, toColumnId, toPosition }`
  - `undo()`: replay inverse move via move API
  - `redo()`: replay forward move via move API
  - Keyboard: Ctrl+Z (undo), Ctrl+Shift+Z (redo)
  - Clear on page reload
- [ ] Notification system:
  - `GET /api/notifications` — user's notifications (with related activity + task info)
  - `PATCH /api/notifications` — mark as read (single or batch)
  - Update all mutation endpoints to create notifications for relevant users
- [ ] NotificationBell component:
  - Unread count badge
  - Dropdown with notification list
  - Click → navigate to task
  - "Mark all as read"
- [ ] Toast on real-time events:
  - Other users' actions → info toast
  - Task assigned to current user → highlighted/emphasized toast
  - Own actions → no toast

**CHECKPOINT**: Filters hide cards but don't change WIP/counts. 3 moves + 3× Ctrl+Z restores exact board. Assigning a task notifies the assignee. Bell shows unread count.

---

## Phase 8 — Dashboard & Analytics

- [ ] `GET /api/projects/[id]/stats`:
  - Tasks per column (count)
  - Tasks per priority (count)
  - Tasks per assignee (count)
  - Overdue tasks count
  - Tasks created vs completed per day (last 30 days)
- [ ] `GET /api/projects/[id]/activity` — paginated activity feed
- [ ] Dashboard page (`app/(protected)/projects/[projectId]/page.tsx` or `dashboard/`):
  - Tasks by column (bar chart — recharts)
  - Tasks by priority (donut/pie chart)
  - Tasks per assignee (horizontal bar)
  - Overdue count card
  - Activity feed (paginated, filterable)
  - Created vs completed trend (line chart, 30 days)
- [ ] Stats cards with animated counters
- [ ] Responsive chart layout

**CHECKPOINT**: Dashboard shows accurate charts. Activity feed matches actual mutations. Charts are responsive.

---

## Phase 9 — Real-Time Collaboration & Presence

- [ ] Create custom server (`src/server.ts`): Next.js + Socket.io on same port
- [ ] Socket.io server setup:
  - Auth middleware (verify NextAuth session from handshake)
  - Room management: join `board:{boardId}` on connection, leave on disconnect
  - User room: join `user:{userId}` for personal notifications
- [ ] Update all mutation API routes to emit Socket.io events:
  - `task:created`, `task:updated`, `task:moved`, `task:deleted`
  - `column:updated`
  - `notification:new`
- [ ] `src/hooks/use-socket.ts`:
  - Connect on board page mount, disconnect on unmount
  - Listen for board events → invalidate TanStack Query cache
  - Mid-drag protection: defer refetch if user is currently dragging
- [ ] `src/hooks/use-presence.ts`:
  - Emit `presence:join` on mount, `presence:leave` on unmount
  - Listen for presence events → show/hide user avatars
- [ ] Board header: presence avatar stack (who's viewing this board)
- [ ] Update package.json dev script to use custom server

**CHECKPOINT**: Two browser tabs on same board → move a card in one → appears in the other within ~1s. Presence avatars update on join/leave. No card yanking mid-drag.

---

## Phase 10 — Polish, Responsive & Deploy

- [ ] Dark/Light theme:
  - System preference detection on first load
  - Toggle button in TopBar
  - No flash on initial render (script in `<head>`)
  - Persist preference in localStorage
- [ ] Responsive layout (< 900px):
  - Columns → full-width swipeable panels
  - Tab bar for column navigation
  - Touch-friendly drag & drop
  - Collapsible sidebar → hamburger menu
- [ ] Loading states: skeleton loaders for board, project list, dashboard, task detail
- [ ] Empty states: no tasks, no projects, no comments, no activity
- [ ] Error states: API failure → retry button, network offline → banner
- [ ] Micro-animations:
  - Card hover lift (subtle shadow + translateY)
  - Drag overlay with rotation + shadow
  - Column highlight pulse on drag-over
  - Shake animation on WIP rejection
  - Smooth transitions on filter show/hide
  - Toast slide-in/out
- [ ] Typography: Inter font from Google Fonts
- [ ] Consistent spacing and color palette audit
- [ ] Accessibility: keyboard navigation, focus management, ARIA labels
- [ ] SEO: meta tags, proper heading hierarchy
- [ ] Final testing: all acceptance criteria from spec.md §9
- [ ] Deploy configuration (Vercel + Neon)

**CHECKPOINT**: All 15 acceptance criteria from spec.md §9 pass. App looks and feels production-ready. Responsive below 900px. Theme toggle works without flash.

---

## Optional (Stretch Goals)

- [ ] File attachments (upload to cloud storage)
- [ ] Subtasks / checklists within cards
- [ ] @mentions in comments
- [ ] Rate limiting on auth endpoints
- [ ] Audit log export (CSV)
- [ ] Board templates
- [ ] Keyboard shortcuts help modal
- [ ] PWA support (offline banner, install prompt)
