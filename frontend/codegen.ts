import { CodegenConfig } from '@graphql-codegen/cli';

/**
 * GraphQL Code Generator Configuration
 *
 * Generates TypeScript types from your GraphQL schema and operations.
 *
 * Usage:
 * - `pnpm codegen` - Generate types once
 * - `pnpm codegen:watch` - Watch mode for development
 *
 * Prerequisites:
 * - Backend server must be running at GRAPHQL_ENDPOINT
 * - Or provide a local schema file
 */

const GRAPHQL_ENDPOINT = process.env.NEXT_PUBLIC_GRAPHQL_URL || 'http://localhost:3001/graphql';

const config: CodegenConfig = {
  // Schema source - can be URL or local file
  schema: GRAPHQL_ENDPOINT,

  // GraphQL documents to scan for operations
  documents: [
    'src/**/*.{ts,tsx}',
    '!src/graphql/generated/**',
    '!src/graphql/operations/user.operations.ts',
    '!src/graphql/fragments/user.fragments.ts',
  ],

  // Ignore errors when schema is unavailable (for CI/CD)
  ignoreNoDocuments: true,

  generates: {
    // Generate types file — schema types only (no operation types to avoid
    // duplicate declarations with typescript-operations)
    'src/graphql/generated/types.ts': {
      plugins: ['typescript'],
      config: {
        // Use strict TypeScript
        strictScalars: true,
        skipTypename: false,
        enumsAsTypes: true,
        // Custom scalar mappings
        scalars: {
          DateTime: 'string',
          Date: 'string',
          JSON: 'Record<string, unknown>',
          UUID: 'string',
        },
        // Naming convention
        namingConvention: {
          typeNames: 'change-case-all#pascalCase',
          enumValues: 'change-case-all#upperCase',
        },
      },
    },

    // Generate SDK with typed hooks
    'src/graphql/generated/graphql-request.ts': {
      plugins: ['typescript', 'typescript-operations', 'typescript-graphql-request'],
      config: {
        strictScalars: true,
        skipTypename: false,
        preResolveTypes: false,
        rawRequest: false,
        // Error policy
        errorType: 'Error',
        scalars: {
          DateTime: 'string',
          Date: 'string',
          JSON: 'Record<string, unknown>',
          UUID: 'string',
        },
      },
    },
  },

  hooks: {
    afterAllFileWrite: ['prettier --write'],
  },
};

export default config;
