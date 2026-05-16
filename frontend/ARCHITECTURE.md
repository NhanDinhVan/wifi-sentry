# Frontend Architecture Documentation

## Overview

The Frontend project is built on **Next.js 16** with App Router, using a **Feature-based** architecture for easy maintenance and scalability. This design is well-suited for Backend Engineers due to its clear structure, similar to module organization in NestJS.

## Tech Stack

| Technology      | Purpose                 | Documentation                                                    |
| --------------- | ----------------------- | ---------------------------------------------------------------- |
| Next.js 16      | React Framework         | [Next.js Docs](https://nextjs.org/docs)                          |
| TypeScript      | Type Safety             | [TypeScript Docs](https://www.typescriptlang.org/docs/)          |
| Tailwind CSS 4  | Styling                 | [Tailwind Docs](https://tailwindcss.com/docs)                    |
| TanStack Query  | Server State Management | [TanStack Query Docs](https://tanstack.com/query/latest)         |
| GraphQL Request | GraphQL Client          | [graphql-request](https://github.com/jasonkuhrt/graphql-request) |
| shadcn/ui       | UI Components           | [shadcn/ui Docs](https://ui.shadcn.com/)                         |
| React Hook Form | Form Management         | [RHF Docs](https://react-hook-form.com/)                         |
| Zod             | Schema Validation       | [Zod Docs](https://zod.dev/)                                     |

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── layout.tsx          # Root layout with Providers
│   ├── page.tsx            # Home page
│   ├── providers.tsx       # Client-side providers
│   └── globals.css         # Global styles
│
├── components/             # Shared UI Components
│   ├── ui/                 # shadcn/ui components
│   │   ├── button.tsx
│   │   └── index.ts
│   └── common/             # Layout, Header, Footer...
│       └── index.ts
│
├── features/               # Feature Modules (Core!)
│   ├── chat/               # Example: Chat feature
│   │   ├── components/     # Feature-specific components
│   │   ├── hooks/          # Feature-specific hooks
│   │   ├── services/       # Feature-specific API calls
│   │   ├── types/          # Feature-specific types
│   │   └── index.ts        # Public exports
│   └── dashboard/          # Example: Dashboard feature
│
├── graphql/                # GraphQL Configuration
│   ├── client.ts           # GraphQL client setup
│   ├── generated/          # Auto-generated types (codegen)
│   ├── operations/         # Queries, Mutations, Subscriptions
│   └── fragments/          # Reusable GraphQL fragments
│
├── hooks/                  # Global Custom Hooks
│   ├── use-debounce.ts
│   ├── use-disclosure.ts
│   ├── use-users.ts        # Example GraphQL hook
│   └── index.ts
│
├── lib/                    # Library Configurations
│   ├── query-client.tsx    # TanStack Query setup
│   ├── axios-client.ts     # Axios setup (if needed for REST)
│   ├── validators.ts       # Zod schemas
│   └── utils.ts            # Utility functions
│
├── services/               # Global API Services
│   └── index.ts
│
└── types/                  # Global TypeScript Types
    ├── api.types.ts        # API response types
    ├── common.types.ts     # Common utility types
    └── index.ts
```

## Naming Conventions

### Files
- **Components**: `kebab-case.tsx` (e.g., `user-profile.tsx`, `data-table.tsx`)
- **Hooks**: `use-*.ts` (e.g., `use-debounce.ts`, `use-users.ts`)
- **Types**: `*.types.ts` (e.g., `api.types.ts`, `user.types.ts`)
- **Services**: `*.service.ts` (e.g., `user.service.ts`)
- **Operations**: `*.operations.ts` (e.g., `user.operations.ts`)

### Code
- **Components**: PascalCase (e.g., `UserProfile`, `DataTable`)
- **Hooks**: camelCase with `use` prefix (e.g., `useDebounce`, `useUsers`)
- **Variables/Functions**: camelCase (e.g., `getUserById`, `isLoading`)
- **Types/Interfaces**: PascalCase (e.g., `User`, `ApiResponse`)
- **Constants**: SCREAMING_SNAKE_CASE (e.g., `API_BASE_URL`)

## GraphQL Integration

### 1. GraphQL Structure

```
src/graphql/
├── client.ts              # GraphQL client with middleware
├── generated/             # Auto-generated (DO NOT EDIT)
│   ├── types.ts           # TypeScript types
│   └── graphql-request.ts # SDK with typed operations
├── operations/            # Your GraphQL operations
│   ├── user.operations.ts
│   └── index.ts
└── fragments/             # Reusable fragments
    ├── user.fragments.ts
    └── index.ts
```

### 2. Write GraphQL Operations

```typescript
// src/graphql/operations/user.operations.ts
import { gql } from 'graphql-request';

export const GET_USERS = gql`
  query GetUsers {
    users {
      id
      email
      firstName
      lastName
    }
  }
`;

export const UPDATE_USER = gql`
  mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      id
      email
    }
  }
`;
```

### 3. Generate Types from Backend Schema

```bash
# Make sure backend is running
pnpm codegen

# Watch mode for development
pnpm codegen:watch
```

### 4. Use in Hooks

```typescript
// src/hooks/use-users.ts
import { useQuery, useMutation } from '@tanstack/react-query';
import { gqlRequest } from '@/graphql/client';
import { GET_USERS } from '@/graphql/operations';

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => gqlRequest<{ users: User[] }>(GET_USERS),
  });
}
```

### 5. Use in Component

```tsx
// src/features/dashboard/components/user-list.tsx
'use client';

import { useUsers } from '@/hooks';

export function UserList() {
  const { data, isLoading, error } = useUsers();

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <ul>
      {data?.users.map((user) => (
        <li key={user.id}>{user.email}</li>
      ))}
    </ul>
  );
}
```

## TanStack Query Patterns

### Query Keys Convention

```typescript
// Centralized query keys
export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...userKeys.lists(), filters] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
};
```

### Invalidation Patterns

```typescript
// After mutation succeeds
const queryClient = useQueryClient();

// Invalidate all user queries
queryClient.invalidateQueries({ queryKey: userKeys.all });

// Invalidate only lists
queryClient.invalidateQueries({ queryKey: userKeys.lists() });

// Update cache directly
queryClient.setQueryData(userKeys.detail(id), newData);
```

## Form Handling with React Hook Form + Zod

### 1. Define Schema

```typescript
// src/lib/validators.ts
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type LoginFormData = z.infer<typeof loginSchema>;
```

### 2. Use in Component

```tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, LoginFormData } from '@/lib/validators';
import { Button } from '@/components/ui/button';

export function LoginForm() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    // Handle login
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('email')} placeholder="Email" />
      {errors.email && <span>{errors.email.message}</span>}

      <input {...register('password')} type="password" placeholder="Password" />
      {errors.password && <span>{errors.password.message}</span>}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Processing...' : 'Login'}
      </Button>
    </form>
  );
}
```

## Feature Module Pattern

Each feature is an independent module with its own structure:

```
src/features/chat/
├── components/           # UI components for this feature
│   ├── chat-input.tsx
│   ├── chat-message.tsx
│   ├── chat-list.tsx
│   └── index.ts
├── hooks/                # Hooks specific to this feature
│   ├── use-chat.ts
│   ├── use-messages.ts
│   └── index.ts
├── services/             # GraphQL operations for this feature
│   ├── chat.operations.ts
│   └── index.ts
├── types/                # Types specific to this feature
│   └── index.ts
└── index.ts              # Public exports
```

### Public Export Pattern

```typescript
// src/features/chat/index.ts
export * from './components';
export * from './hooks';
export * from './types';
// Don't export services - use them internally in hooks
```

### Using Feature

```tsx
// Import from feature
import { ChatList, ChatInput, useChat } from '@/features/chat';

function ChatPage() {
  const { messages, sendMessage } = useChat();

  return (
    <div>
      <ChatList messages={messages} />
      <ChatInput onSend={sendMessage} />
    </div>
  );
}
```

## Comparison with Backend (NestJS)

| Frontend (Next.js)    | Backend (NestJS) | Purpose            |
| --------------------- | ---------------- | ------------------ |
| `src/features/`       | `src/modules/`   | Feature modules    |
| `components/`         | `controllers/`   | UI/API handlers    |
| `hooks/`              | `services/`      | Business logic     |
| `types/`              | `dtos/`          | Type definitions   |
| `graphql/operations/` | `resolvers/`     | GraphQL operations |
| `lib/validators.ts`   | `validators/`    | Validation schemas |

## Scripts

```bash
# Development
pnpm dev              # Start dev server

# Build & Production
pnpm build            # Build for production
pnpm start            # Start production server

# Code Quality
pnpm lint             # Run ESLint
pnpm lint:fix         # Fix ESLint errors
pnpm format           # Format code with Prettier
pnpm format:check     # Check formatting
pnpm type-check       # TypeScript check

# GraphQL
pnpm codegen          # Generate types from schema
pnpm codegen:watch    # Watch mode
```

## Environment Variables

```env
# .env.local
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_GRAPHQL_URL=http://localhost:3001/graphql
```

## Best Practices

### 1. TypeScript Strict Mode
- Never use `any` - use `unknown` if needed
- Define types clearly for all API responses
- Use type inference when possible

### 2. Server vs Client Components
- Default to Server Component
- Add `'use client'` when needed:
  - useState, useEffect
  - Event handlers (onClick, onChange...)
  - Browser APIs

### 3. Error Handling
- Use error boundaries for UI errors
- Handle GraphQL errors in middleware
- Show user-friendly error messages

### 4. Performance
- Use appropriate `staleTime` in queries
- Lazy load components with `dynamic`
- Optimize images with `next/image`
