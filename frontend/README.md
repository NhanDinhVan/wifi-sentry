# Frontend - Fullstack NestJS AI Agent

Modern Next.js 16 frontend with TypeScript, Tailwind CSS, and GraphQL integration.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript (Strict Mode)
- **Styling**: Tailwind CSS 4 + shadcn/ui
- **State Management**: TanStack Query v5
- **GraphQL**: graphql-request + Code Generator
- **Forms**: React Hook Form + Zod
- **Code Quality**: ESLint + Prettier

## Quick Start

```bash
# Install dependencies
pnpm install

# Setup environment
cp .env.example .env.local

# Generate GraphQL types (requires backend running)
pnpm codegen

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/              # Next.js App Router (pages)
├── components/       # Shared UI components
│   ├── ui/           # shadcn/ui components
│   └── common/       # Layout, Header, Footer
├── features/         # Feature modules (recommended pattern)
├── graphql/          # GraphQL config & operations
├── hooks/            # Global custom hooks
├── lib/              # Library configurations
├── services/         # Global API services
└── types/            # Global TypeScript types
```

## Available Scripts

| Script            | Description              |
| ----------------- | ------------------------ |
| `pnpm dev`        | Start development server |
| `pnpm build`      | Build for production     |
| `pnpm start`      | Start production server  |
| `pnpm lint`       | Run ESLint               |
| `pnpm lint:fix`   | Fix ESLint errors        |
| `pnpm format`     | Format with Prettier     |
| `pnpm codegen`    | Generate GraphQL types   |
| `pnpm type-check` | TypeScript check         |

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) - Detailed architecture documentation
- [INSTRUCTIONS.md](./INSTRUCTIONS.md) - Development instructions for Backend Engineers

## Environment Variables

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_GRAPHQL_URL=http://localhost:3001/graphql
```

## Adding UI Components

```bash
# Add shadcn/ui components
npx shadcn@latest add button dialog form input
```

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [TanStack Query](https://tanstack.com/query)
- [shadcn/ui](https://ui.shadcn.com)
- [Tailwind CSS](https://tailwindcss.com)
