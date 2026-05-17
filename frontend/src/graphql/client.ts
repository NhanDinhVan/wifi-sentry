import { GraphQLClient, RequestMiddleware, ResponseMiddleware } from 'graphql-request';

/**
 * GraphQL Configuration
 */
const GRAPHQL_ENDPOINT = process.env.NEXT_PUBLIC_GRAPHQL_URL || 'http://localhost:3001/api/client';

/**
 * Request Middleware
 * - Thêm Authorization header nếu có token
 */
const requestMiddleware: RequestMiddleware = async (request) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      return {
        ...request,
        headers: {
          ...request.headers,
          Authorization: `Bearer ${token}`,
        },
      };
    }
  }
  return request;
};

/**
 * Response Middleware
 * - Log errors trong development
 * - Xử lý unauthorized errors
 */
const responseMiddleware: ResponseMiddleware = (response) => {
  if (response instanceof Error) {
    console.error('[GraphQL Error]', response);
  }

  // Handle GraphQL errors
  if ('errors' in response && response.errors) {
    const errors = response.errors as Array<{ message: string; extensions?: { code?: string } }>;

    // Check for unauthorized error
    const unauthorizedError = errors.find(
      (error) =>
        error.extensions?.code === 'UNAUTHENTICATED' || error.message.includes('Unauthorized')
    );

    if (unauthorizedError && typeof window !== 'undefined') {
      // TODO: Implement refresh token or redirect to login
      console.warn('[GraphQL] Unauthorized - Token may have expired');
    }
  }
};

/**
 * GraphQL Client Instance
 *
 * Configured with:
 * - Automatic token injection
 * - Error handling middleware
 * - Type-safe request/response
 */
export const graphqlClient = new GraphQLClient(GRAPHQL_ENDPOINT, {
  requestMiddleware,
  responseMiddleware,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Helper function to make typed GraphQL requests
 *
 * @example
 * ```ts
 * import { gqlRequest } from '@/lib/graphql-client';
 * import { GET_USERS, GetUsersQuery } from '@/graphql/operations';
 *
 * const data = await gqlRequest<GetUsersQuery>(GET_USERS);
 * ```
 */
export async function gqlRequest<T, V extends object = object>(
  document: string,
  variables?: V
): Promise<T> {
  return graphqlClient.request<T>(document, variables);
}

/**
 * Create a new GraphQL client with custom endpoint
 * Useful for server-side requests or testing
 */
export function createGraphQLClient(endpoint: string, token?: string): GraphQLClient {
  return new GraphQLClient(endpoint, {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
}
