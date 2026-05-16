---
description: 'Frontend conventions: Next.js architecture, feature module pattern, GraphQL integration, TanStack Query patterns, form handling, naming conventions, and step-by-step feature guide.'
applyTo: 'frontend/**'
---

# Frontend Conventions

> For workspace overview, service communication flow, and cross-service rules, see `.github/instructions/project.instructions.md`.

## Tech Stack

| Technology      | Purpose                 |
|-----------------|-------------------------|
| Next.js 16      | React framework (App Router) |
| TypeScript      | Strict mode             |
| Tailwind CSS 4  | Styling                 |
| shadcn/ui       | UI component library    |
| TanStack Query v5 | Server state management |
| graphql-request | GraphQL client          |
| React Hook Form | Form management         |
| Zod             | Schema validation       |

> ⚠️ This project uses **Next.js 16** with React 19. APIs, conventions, and file structure may differ from older versions. Read `node_modules/next/dist/docs/` before writing any code if uncertain.

## Project Structure

```
src/
├── app/                    # Next.js App Router (pages & layouts)
│   ├── layout.tsx          # Root layout with Providers
│   ├── page.tsx            # Home page
│   ├── providers.tsx       # Client-side providers (QueryClient, etc.)
│   └── globals.css         # Global styles
│
├── components/             # Shared UI components
│   ├── ui/                 # shadcn/ui generated components
│   └── common/             # App-level layout: Header, Footer, etc.
│
├── features/               # Feature modules (primary pattern)
│   └── {feature}/
│       ├── components/     # Feature-specific UI components
│       ├── hooks/          # Feature-specific hooks (data + logic)
│       ├── services/       # GraphQL operations for this feature
│       ├── types/          # Feature-specific TypeScript types
│       └── index.ts        # Public barrel export
│
├── graphql/                # GraphQL configuration
│   ├── client.ts           # graphql-request client setup
│   ├── generated/          # Auto-generated — DO NOT EDIT
│   ├── operations/         # Shared queries, mutations, subscriptions
│   └── fragments/          # Reusable GraphQL fragments
│
├── hooks/                  # Global custom hooks
├── lib/                    # Library configs (query-client, validators, utils)
├── services/               # Global API services
└── types/                  # Global TypeScript types
```

## Naming Conventions

### Files
- Components: `kebab-case.tsx` — `user-profile.tsx`, `data-table.tsx`
- Hooks: `use-*.ts` — `use-debounce.ts`, `use-devices.ts`
- Operations: `*.operations.ts` — `device.operations.ts`
- Types: `*.types.ts` — `api.types.ts`
- Services: `*.service.ts`

### Code
- Components: PascalCase — `UserProfile`, `DataTable`
- Hooks: camelCase with `use` prefix — `useDebounce`, `useDevices`
- Variables/functions: camelCase — `getUserById`, `isLoading`
- Types/Interfaces: PascalCase — `Device`, `ApiResponse`
- Constants: SCREAMING_SNAKE_CASE — `API_BASE_URL`

## Server vs Client Components

Default to **Server Component**. Add `'use client'` only when you need:
- `useState`, `useEffect`, or other React hooks
- Event handlers (`onClick`, `onChange`, etc.)
- Browser APIs (`window`, `document`)
- Third-party libraries that require DOM access

```tsx
// Server Component — no directive needed
export default async function DevicesPage() {
  return <DeviceList />  // DeviceList can be a Client Component internally
}

// Client Component
'use client'
export function DeviceList() {
  const { data } = useDevices()  // TanStack Query hook
  ...
}
```

## Feature Module Pattern

Each feature is a self-contained module. **This is the primary pattern for new features.**

```
src/features/devices/
├── components/
│   ├── device-list.tsx
│   ├── device-card.tsx
│   └── index.ts
├── hooks/
│   ├── use-devices.ts
│   └── index.ts
├── services/
│   ├── device.operations.ts   # GraphQL operations
│   └── index.ts
├── types/
│   └── index.ts
└── index.ts                   # Public exports (components, hooks, types — not services)
```

Public export pattern:
```typescript
// src/features/devices/index.ts
export * from './components'
export * from './hooks'
export * from './types'
// Do NOT export services — use them internally in hooks only
```

Import from feature:
```tsx
import { DeviceList, DeviceCard, useDevices } from '@/features/devices'
```

## Step-by-Step: Add a New Feature

**1. Create directory structure:**
```bash
mkdir -p src/features/devices/{components,hooks,services,types}
```

**2. Define types** (`src/features/devices/types/index.ts`):
```typescript
export interface Device {
  id: string
  name: string
  macAddress: string
  status: 'ONLINE' | 'OFFLINE' | 'SUSPICIOUS'
  createdAt: string
}
```

**3. Write GraphQL operations** (`src/features/devices/services/device.operations.ts`):
```typescript
import { gql } from 'graphql-request'

export const GET_DEVICES = gql`
  query GetDevices {
    getAllDevices {
      id
      name
      macAddress
      status
    }
  }
`
```

**4. Create custom hook** (`src/features/devices/hooks/use-devices.ts`):
```typescript
import { useQuery } from '@tanstack/react-query'
import { gqlRequest } from '@/graphql/client'
import { GET_DEVICES } from '../services/device.operations'
import type { Device } from '../types'

export const deviceKeys = {
  all: ['devices'] as const,
  lists: () => [...deviceKeys.all, 'list'] as const,
  detail: (id: string) => [...deviceKeys.all, 'detail', id] as const,
}

export function useDevices() {
  return useQuery({
    queryKey: deviceKeys.lists(),
    queryFn: () => gqlRequest<{ getAllDevices: Device[] }>(GET_DEVICES),
  })
}
```

**5. Build components** using the hook, not the operation directly.

**6. Add barrel exports** at each `index.ts` level.

**7. Create route page** (`src/app/devices/page.tsx`):
```tsx
import { DeviceList } from '@/features/devices'

export default function DevicesPage() {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">Devices</h1>
      <DeviceList />
    </div>
  )
}
```

**8. Regenerate GraphQL types** if you added new operations:
```bash
pnpm codegen
```

## GraphQL Integration

### Client Setup

```typescript
// src/graphql/client.ts
import { GraphQLClient } from 'graphql-request'

export const gqlClient = new GraphQLClient(
  process.env.NEXT_PUBLIC_GRAPHQL_URL!
)

export function gqlRequest<T>(query: string, variables?: object): Promise<T> {
  return gqlClient.request<T>(query, variables)
}
```

### Operations Location

- Feature-specific operations: `src/features/{name}/services/{name}.operations.ts`
- Shared/cross-feature operations: `src/graphql/operations/{name}.operations.ts`
- Reusable fragments: `src/graphql/fragments/`

### Codegen

```bash
# Requires backend running at localhost:3001
pnpm codegen        # Generate once
pnpm codegen:watch  # Watch mode during development
```

Generated files land in `src/graphql/generated/` — do not edit them manually.

## TanStack Query Patterns

### Query Keys Convention

```typescript
export const deviceKeys = {
  all: ['devices'] as const,
  lists: () => [...deviceKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...deviceKeys.lists(), filters] as const,
  details: () => [...deviceKeys.all, 'detail'] as const,
  detail: (id: string) => [...deviceKeys.details(), id] as const,
}
```

### Common Patterns

**Simple query:**
```typescript
function useDevices() {
  return useQuery({
    queryKey: deviceKeys.lists(),
    queryFn: () => gqlRequest<{ getAllDevices: Device[] }>(GET_DEVICES),
  })
}
```

**Query with variables:**
```typescript
function useDevice(id: string) {
  return useQuery({
    queryKey: deviceKeys.detail(id),
    queryFn: () => gqlRequest(GET_DEVICE, { id }),
    enabled: !!id,
  })
}
```

**Mutation with cache invalidation:**
```typescript
function useCreateDevice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateDeviceInput) =>
      gqlRequest<{ createDevice: Device }>(CREATE_DEVICE, { input }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deviceKeys.lists() })
    },
  })
}
```

**Pagination:**
```typescript
function useInfiniteDevices() {
  return useInfiniteQuery({
    queryKey: [...deviceKeys.lists(), 'infinite'],
    queryFn: ({ pageParam = 0 }) =>
      gqlRequest(GET_DEVICES, { offset: pageParam, limit: 10 }),
    getNextPageParam: (lastPage, pages) => {
      if (lastPage.getAllDevices.length < 10) return undefined
      return pages.length * 10
    },
    initialPageParam: 0,
  })
}
```

### Loading & Error States

```tsx
function MyComponent() {
  const { data, isLoading, error } = useQuery(...)

  if (isLoading) return <Skeleton />
  if (error) return <div className="text-red-500">{error.message}</div>

  return <Content data={data} />
}
```

## Form Handling (React Hook Form + Zod)

**1. Define schema:**
```typescript
// src/lib/validators.ts (shared) or src/features/{name}/types/
import { z } from 'zod'

export const deviceSchema = z.object({
  name: z.string().min(1, 'Device name is required'),
  macAddress: z.string().regex(/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/, 'Invalid MAC address'),
  notes: z.string().optional(),
})

export type DeviceFormData = z.infer<typeof deviceSchema>
```

**2. Use in component:**
```tsx
'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { deviceSchema, type DeviceFormData } from '../types'

export function CreateDeviceForm() {
  const { mutate, isPending } = useCreateDevice()
  const { register, handleSubmit, formState: { errors } } = useForm<DeviceFormData>({
    resolver: zodResolver(deviceSchema),
  })

  return (
    <form onSubmit={handleSubmit((data) => mutate(data))}>
      <input {...register('name')} />
      {errors.name && <p className="text-red-500 text-sm">{errors.name.message}</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? 'Saving...' : 'Add Device'}
      </Button>
    </form>
  )
}
```

## Adding UI Components (shadcn/ui)

```bash
# Install a new shadcn/ui component
npx shadcn@latest add dialog
npx shadcn@latest add form
npx shadcn@latest add table
```

Components land in `src/components/ui/`. Import from there:
```tsx
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
```

## State Management Guide

| State type              | Solution               | When to use                              |
|-------------------------|------------------------|------------------------------------------|
| Server/remote data      | TanStack Query         | Anything fetched from GraphQL (default)  |
| Light client state      | React Context          | Auth state, theme, small shared values   |
| Complex client state    | Zustand                | Multi-step flows, complex local UI state |
| Form state              | React Hook Form        | All forms                                |

Prefer TanStack Query cache for server state. Do not duplicate remote data into `useState`.

## Environment Variables

```env
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_GRAPHQL_URL=http://localhost:3001/graphql
```

Copy `.env.example` to `.env.local` on first setup.

## Pre-Push Checklist

```bash
pnpm lint          # No ESLint errors
pnpm type-check    # No TypeScript errors
pnpm build         # Build succeeds
# Test manually with backend running
```

## Debugging Tips

- **React Query Devtools**: visible bottom-right during development — inspect all queries, cache, timing
- **Type errors after API change**: run `pnpm codegen`, then restart TS server (`Ctrl+Shift+P` → "TypeScript: Restart TS Server")
- **GraphQL request logging**: check the Network tab in browser DevTools, filter by the GraphQL endpoint
