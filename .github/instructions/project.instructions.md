---
description: 'wifi-sentry workspace overview: architecture, goals, structure, service responsibilities, communication flow, shared conventions, Git workflow, common commands, and AI navigation guide.'
applyTo: '**'
---

# wifi-sentry — Workspace Overview

## What This Project Is

wifi-sentry is a WiFi monitoring and security platform. It detects network anomalies, tracks connected devices, and surfaces suspicious activity to operators.

## Architecture

```
┌─────────────────────┐    GraphQL API     ┌──────────────────────────────┐
│  Frontend           │  ─────────────→   │  Backend                     │
│  Next.js 16         │  localhost:3001   │  NestJS 11 + Apollo Server   │
│  localhost:3000     │                   │  PostgreSQL + TypeORM        │
└─────────────────────┘                   └──────────────────────────────┘
```

GraphQL is the **only** API contract between frontend and backend. No REST endpoints should be added without discussion.

## Workspace Structure

```
wifi-sentry/                        ← Git root
├── .github/
│   └── instructions/               ← Primary AI instruction files
│       ├── project.instructions.md ← You are here — workspace overview
│       ├── backend.instructions.md ← Backend conventions & patterns
│       └── frontend.instructions.md← Frontend conventions & patterns
│
├── backend/                        ← NestJS API server (pnpm)
│   ├── .github/
│   │   ├── copilot-instructions.md ← Code review guidelines
│   │   ├── instructions/           ← Detailed backend references
│   │   │   ├── overview.instructions.md
│   │   │   ├── typescript.instructions.md
│   │   │   └── migration.instructions.md
│   │   └── prompts/
│   │       ├── spec.prompt.md      ← Generate feature spec
│   │       └── task.prompt.md      ← Execute spec task
│   └── src/
│
├── frontend/                       ← Next.js web app (npm/pnpm)
│   └── src/
│
├── package.json                    ← Root workspace scripts
└── .gitignore
```

## Service Responsibilities

### Backend (`backend/`)
- GraphQL API built on NestJS 11 + Apollo Server v4
- PostgreSQL database, schema managed via TypeORM migrations
- All business logic, authentication, authorization
- Exposes schema at `http://localhost:3001/graphql`

### Frontend (`frontend/`)
- Next.js 16 App Router, React 19
- GraphQL client via `graphql-request` + TanStack Query v5
- UI rendering and user interaction only
- Types auto-generated from backend schema via `graphql-codegen`
- Never contains business logic or direct database access

## Communication Flow

```
1. Backend: define resolvers and types in NestJS GraphQL schema
2. Frontend: write operations in src/graphql/operations/
3. Frontend: run `pnpm codegen` → generates typed SDK from live backend schema
4. Frontend: use generated types in hooks (TanStack Query)
5. Components consume hooks — never call GraphQL directly from components
```

Frontend environment (`frontend/.env.local`):
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_GRAPHQL_URL=http://localhost:3001/graphql
```

## Common Commands

```bash
# ── Workspace root (npm) ──────────────────────────────────────
npm run dev           # Start backend + frontend concurrently
npm run backend       # Start backend only (watch mode)
npm run frontend      # Start frontend only (dev mode)
npm run install       # Install all dependencies
npm run build         # Build backend then frontend

# ── Backend (cd backend/) ────────────────────────────────────
pnpm dev                              # Start with watch
pnpm build                            # Compile to dist/
pnpm migration:generate <PascalName>  # Generate migration from entity diff
pnpm migration:run                    # Apply pending migrations
pnpm migration:revert                 # Revert last migration
pnpm test                             # Unit tests
pnpm lint                             # ESLint

# ── Frontend (cd frontend/) ───────────────────────────────────
pnpm dev              # Start Next.js dev server
pnpm build            # Production build
pnpm codegen          # Generate GraphQL types from backend schema
pnpm codegen:watch    # Watch mode codegen
pnpm type-check       # TypeScript check
pnpm lint             # ESLint
```

## Shared Development Conventions

- **TypeScript strict mode** everywhere — no `any`, no non-null assertions (`!`) without a justification comment
- **No shared code directory** — frontend and backend are independent packages; types cross the boundary via codegen only
- **Linting before commit** — run `pnpm lint` and `pnpm type-check` in each sub-project before pushing
- **Secrets never committed** — `.env` and `.env.local` are gitignored; use `.env.example` as a template

## Git Workflow

- Default branch: `main`
- Feature branches: `feat/<short-description>`
- Bug fixes: `fix/<short-description>`
- Commit format: `type(scope): description` — e.g. `feat(backend): add device resolver`, `fix(frontend): auth redirect loop`
- Never commit: `.env*`, `dist/`, `.next/`, `src/graphql/generated/`, `node_modules/`
- Run lint and type-check before opening a PR

## Rules for New Features

**Backend-only change:**
1. Add/modify TypeORM entity in `src/databases/postgres/entities/<feature>/`
2. Generate migration: `pnpm migration:generate <PascalName>`
3. Add service, resolver, DTOs, interfaces under `src/modules/client/<feature>/`
4. Register new feature module in `client.module.ts`

**Frontend-only change:**
1. Create `src/features/<name>/` with components, hooks, services, types
2. Write GraphQL operations in `services/<name>.operations.ts`
3. Run `pnpm codegen` to sync types with backend schema
4. Build components, add route in `src/app/<path>/page.tsx`

**Cross-service change (new API field or operation):**
1. Implement the resolver/mutation in backend first
2. Run `pnpm codegen` in frontend — never assume a schema field exists without codegen
3. Implement frontend consumption using the generated types

## Deployment Assumptions

- **Backend**: Node.js process — `pnpm build` → `node dist/main.js`
- **Frontend**: Next.js standard — `pnpm build` → `pnpm start` (or static export)
- PostgreSQL must be running and fully migrated before backend starts
- All `NEXT_PUBLIC_*` env vars must be set at build time for frontend

## AI Agent Navigation Guide

| Task | Primary instruction file |
|------|--------------------------|
| Add a backend feature module | `.github/instructions/backend.instructions.md` |
| Write or modify a database migration | `backend/.github/instructions/migration.instructions.md` |
| TypeScript questions (backend) | `backend/.github/instructions/typescript.instructions.md` |
| Add a frontend feature | `.github/instructions/frontend.instructions.md` |
| Full workspace overview | This file |
| Generate a feature spec | `backend/.github/prompts/spec.prompt.md` |
| Execute a spec task | `backend/.github/prompts/task.prompt.md` |

> When implementing features, check existing patterns first. `backend/src/modules/client/users/` is the canonical backend feature reference. `frontend/src/features/` is the canonical frontend feature reference.
