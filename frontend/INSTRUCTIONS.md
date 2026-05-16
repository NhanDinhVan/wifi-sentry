# Frontend Development Instructions

## For Backend Engineers

This document provides detailed instructions for developing the Frontend project, written for Backend Engineers familiar with NestJS/GraphQL.

---

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd frontend
pnpm install
```

### 2. Configure Environment

```bash
# Copy env example file
cp .env.example .env.local

# Edit environment variables
# NEXT_PUBLIC_API_URL=http://localhost:3001
# NEXT_PUBLIC_GRAPHQL_URL=http://localhost:3001/graphql
```

### 3. Generate GraphQL Types (Important!)

```bash
# Make sure backend is running
cd ../backend && pnpm start:dev

# Open new terminal, generate types
cd frontend && pnpm codegen
```

### 4. Run Development Server

```bash
pnpm dev
```

Open http://localhost:3000

---

## 📁 Workflow: Add New Feature

### Example: Add "Products" Feature

#### Step 1: Create Directory Structure

```bash
mkdir -p src/features/products/{components,hooks,services,types}
```

#### Step 2: Define Types

```typescript
// src/features/products/types/index.ts
export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  createdAt: string;
}

export interface CreateProductInput {
  name: string;
  price: number;
  description?: string;
}
```

#### Step 3: Write GraphQL Operations

```typescript
// src/features/products/services/product.operations.ts
import { gql } from 'graphql-request';

export const GET_PRODUCTS = gql`
  query GetProducts($limit: Int, $offset: Int) {
    products(limit: $limit, offset: $offset) {
      id
      name
      price
      description
    }
  }
`;

export const CREATE_PRODUCT = gql`
  mutation CreateProduct($input: CreateProductInput!) {
    createProduct(input: $input) {
      id
      name
      price
    }
  }
`;
```

#### Step 4: Create Custom Hooks

```typescript
// src/features/products/hooks/use-products.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { gqlRequest } from '@/graphql/client';
import { GET_PRODUCTS, CREATE_PRODUCT } from '../services/product.operations';
import type { Product, CreateProductInput } from '../types';

// Query keys
export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  detail: (id: string) => [...productKeys.all, 'detail', id] as const,
};

// Hook to fetch product list
export function useProducts(limit = 10, offset = 0) {
  return useQuery({
    queryKey: [...productKeys.lists(), { limit, offset }],
    queryFn: () =>
      gqlRequest<{ products: Product[] }>(GET_PRODUCTS, { limit, offset }),
  });
}

// Hook to create new product
export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateProductInput) =>
      gqlRequest<{ createProduct: Product }>(CREATE_PRODUCT, { input }),
    onSuccess: () => {
      // Invalidate cache to refetch list
      queryClient.invalidateQueries({ queryKey: productKeys.lists() });
    },
  });
}
```

#### Step 5: Create Components

```tsx
// src/features/products/components/product-list.tsx
'use client';

import { useProducts } from '../hooks/use-products';
import type { Product } from '../types';

export function ProductList() {
  const { data, isLoading, error } = useProducts();

  if (isLoading) {
    return <div className="animate-pulse">Loading products...</div>;
  }

  if (error) {
    return <div className="text-red-500">Error: {error.message}</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {data?.products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

function ProductCard({ product }: { product: Product }) {
  return (
    <div className="border rounded-lg p-4 hover:shadow-lg transition-shadow">
      <h3 className="font-semibold text-lg">{product.name}</h3>
      <p className="text-gray-600">{product.description}</p>
      <p className="text-xl font-bold mt-2">${product.price}</p>
    </div>
  );
}
```

```tsx
// src/features/products/components/create-product-form.tsx
'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateProduct } from '../hooks/use-products';
import { Button } from '@/components/ui/button';

const productSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  price: z.number().positive('Price must be greater than 0'),
  description: z.string().optional(),
});

type ProductFormData = z.infer<typeof productSchema>;

export function CreateProductForm() {
  const { mutate: createProduct, isPending } = useCreateProduct();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
  });

  const onSubmit = (data: ProductFormData) => {
    createProduct(data, {
      onSuccess: () => {
        reset();
        // Show toast or notification
      },
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-sm font-medium">Product Name</label>
        <input
          {...register('name')}
          className="mt-1 block w-full rounded-md border px-3 py-2"
        />
        {errors.name && (
          <p className="text-red-500 text-sm">{errors.name.message}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium">Price</label>
        <input
          {...register('price', { valueAsNumber: true })}
          type="number"
          className="mt-1 block w-full rounded-md border px-3 py-2"
        />
        {errors.price && (
          <p className="text-red-500 text-sm">{errors.price.message}</p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium">Description</label>
        <textarea
          {...register('description')}
          className="mt-1 block w-full rounded-md border px-3 py-2"
          rows={3}
        />
      </div>

      <Button type="submit" disabled={isPending}>
        {isPending ? 'Creating...' : 'Create Product'}
      </Button>
    </form>
  );
}
```

#### Step 6: Export from Feature

```typescript
// src/features/products/components/index.ts
export * from './product-list';
export * from './create-product-form';

// src/features/products/hooks/index.ts
export * from './use-products';

// src/features/products/services/index.ts
export * from './product.operations';

// src/features/products/index.ts (main export)
export * from './components';
export * from './hooks';
export * from './types';
```

#### Step 7: Create Route Page

```tsx
// src/app/products/page.tsx
import { ProductList, CreateProductForm } from '@/features/products';

export default function ProductsPage() {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">Products</h1>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3">
          <ProductList />
        </div>

        <div>
          <h2 className="text-xl font-semibold mb-4">Add New Product</h2>
          <CreateProductForm />
        </div>
      </div>
    </div>
  );
}
```

---

## 🎨 Add UI Components (shadcn/ui)

### Install New Component

```bash
# View available components
npx shadcn@latest add

# Install specific component
npx shadcn@latest add dialog
npx shadcn@latest add form
npx shadcn@latest add input
npx shadcn@latest add table
```

### Usage

```tsx
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader } from '@/components/ui/dialog';

function MyComponent() {
  return (
    <Dialog>
      <DialogContent>
        <DialogHeader>Title</DialogHeader>
        <Button>Click me</Button>
      </DialogContent>
    </Dialog>
  );
}
```

---

## 🔄 Working with GraphQL

### Pattern 1: Simple Query

```typescript
import { useQuery } from '@tanstack/react-query';
import { gqlRequest } from '@/graphql/client';

const GET_DATA = gql`
  query GetData {
    data {
      id
      name
    }
  }
`;

function useData() {
  return useQuery({
    queryKey: ['data'],
    queryFn: () => gqlRequest(GET_DATA),
  });
}
```

### Pattern 2: Query with Variables

```typescript
function useDataById(id: string) {
  return useQuery({
    queryKey: ['data', id],
    queryFn: () => gqlRequest(GET_DATA_BY_ID, { id }),
    enabled: !!id, // Only fetch when id exists
  });
}
```

### Pattern 3: Mutation with Optimistic Update

```typescript
function useUpdateData() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }) => gqlRequest(UPDATE_DATA, { id, input }),

    // Optimistic update
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['data', variables.id] });
      const previousData = queryClient.getQueryData(['data', variables.id]);

      queryClient.setQueryData(['data', variables.id], (old) => ({
        ...old,
        ...variables.input,
      }));

      return { previousData };
    },

    // Rollback on error
    onError: (err, variables, context) => {
      queryClient.setQueryData(['data', variables.id], context?.previousData);
    },

    // Refetch after success
    onSettled: (data, error, variables) => {
      queryClient.invalidateQueries({ queryKey: ['data', variables.id] });
    },
  });
}
```

### Pattern 4: Infinite Query (Pagination)

```typescript
import { useInfiniteQuery } from '@tanstack/react-query';

function useInfiniteProducts() {
  return useInfiniteQuery({
    queryKey: ['products', 'infinite'],
    queryFn: ({ pageParam = 0 }) =>
      gqlRequest(GET_PRODUCTS, { offset: pageParam, limit: 10 }),
    getNextPageParam: (lastPage, pages) => {
      if (lastPage.products.length < 10) return undefined;
      return pages.length * 10;
    },
    initialPageParam: 0,
  });
}
```

---

## 🧪 Testing Patterns

### Test a Hook

```typescript
// src/hooks/__tests__/use-users.test.tsx
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useUsers } from '../use-users';

const wrapper = ({ children }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);

describe('useUsers', () => {
  it('should fetch users', async () => {
    const { result } = renderHook(() => useUsers(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.users).toHaveLength(10);
  });
});
```

---

## 🔧 Debugging Tips

### 1. React Query Devtools

- Automatically visible in the bottom right corner during development
- Click to view all queries and cache state
- Check query timing, refetch, errors

### 2. GraphQL Network Tab

```typescript
// Add logging for GraphQL requests
const responseMiddleware = (response) => {
  if (process.env.NODE_ENV === 'development') {
    console.log('[GraphQL Response]', response);
  }
};
```

### 3. Type Errors

When you see type errors from GraphQL:

```bash
# Regenerate types
pnpm codegen

# If still errors, check backend schema is updated
# And restart TypeScript server in VS Code
# Cmd/Ctrl + Shift + P -> "TypeScript: Restart TS Server"
```

---

## 📝 Checklist Before Push

- [ ] `pnpm lint` - No ESLint errors
- [ ] `pnpm format:check` - Code is formatted
- [ ] `pnpm type-check` - No TypeScript errors
- [ ] `pnpm build` - Build succeeds
- [ ] Test locally with backend

---

## ❓ FAQ

### Q: When to use Server Component vs Client Component?

**Server Component (default):**
- Fetch data from server
- No interactivity needed
- SEO important

**Client Component (`'use client'`):**
- useState, useEffect
- Event handlers (onClick, onChange)
- Browser APIs
- Third-party libraries needing window/document

### Q: How to handle loading states?

```tsx
function MyComponent() {
  const { data, isLoading, error } = useQuery(...);

  if (isLoading) return <Skeleton />; // Loading state
  if (error) return <ErrorBoundary error={error} />; // Error state

  return <Content data={data} />; // Success state
}
```

### Q: How to share state between components?

1. **Props drilling** - For small apps
2. **React Query cache** - Server state (recommended)
3. **Context API** - Light client state
4. **Zustand** - Complex client state

### Q: How does code style differ from Backend?

| Aspect               | Backend (NestJS)      | Frontend (Next.js)  |
| -------------------- | --------------------- | ------------------- |
| Dependency Injection | Constructor injection | Hooks               |
| State                | Class properties      | useState/useQuery   |
| Side Effects         | Services              | useEffect/mutations |
| Validation           | class-validator       | Zod                 |
| Error Handling       | Exception filters     | Error boundaries    |

---

## 🔗 Useful Links

- [Next.js Documentation](https://nextjs.org/docs)
- [TanStack Query Guide](https://tanstack.com/query/latest/docs/framework/react/overview)
- [shadcn/ui Components](https://ui.shadcn.com/docs/components)
- [Tailwind CSS Docs](https://tailwindcss.com/docs)
- [React Hook Form](https://react-hook-form.com/get-started)
- [Zod Documentation](https://zod.dev/)
