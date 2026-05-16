import { useQuery, useMutation, useQueryClient, UseQueryResult } from '@tanstack/react-query';
import { gqlRequest, graphqlClient } from '@/graphql/client';
import { GET_USERS, GET_USER_BY_ID, UPDATE_USER } from '@/graphql/operations';

/**
 * User Types
 * Lưu ý: Khi chạy `pnpm codegen`, các types này sẽ được auto-generate
 */
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  email?: string;
}

/**
 * Query Keys - Centralized query key management
 * Giúp dễ dàng invalidate cache khi cần
 */
export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...userKeys.lists(), filters] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
};

/**
 * Hook: useUsers
 * Lấy danh sách tất cả users
 *
 * @example
 * ```tsx
 * function UserList() {
 *   const { data, isLoading, error } = useUsers();
 *
 *   if (isLoading) return <Loading />;
 *   if (error) return <Error message={error.message} />;
 *
 *   return (
 *     <ul>
 *       {data?.users.map(user => (
 *         <li key={user.id}>{user.email}</li>
 *       ))}
 *     </ul>
 *   );
 * }
 * ```
 */
export function useUsers(): UseQueryResult<{ users: User[] }, Error> {
  return useQuery({
    queryKey: userKeys.lists(),
    queryFn: async () => {
      return gqlRequest<{ users: User[] }>(GET_USERS);
    },
  });
}

/**
 * Hook: useUser
 * Lấy thông tin chi tiết của một user
 *
 * @param id - User ID
 *
 * @example
 * ```tsx
 * function UserProfile({ userId }: { userId: string }) {
 *   const { data, isLoading } = useUser(userId);
 *
 *   if (isLoading) return <Loading />;
 *
 *   return <div>{data?.user.email}</div>;
 * }
 * ```
 */
export function useUser(id: string): UseQueryResult<{ user: User }, Error> {
  return useQuery({
    queryKey: userKeys.detail(id),
    queryFn: async () => {
      return gqlRequest<{ user: User }>(GET_USER_BY_ID, { id });
    },
    enabled: !!id, // Chỉ fetch khi có id
  });
}

/**
 * Hook: useUpdateUser
 * Mutation để cập nhật thông tin user
 *
 * @example
 * ```tsx
 * function EditUserForm({ userId }: { userId: string }) {
 *   const { mutate, isPending } = useUpdateUser();
 *
 *   const handleSubmit = (data: UpdateUserInput) => {
 *     mutate(
 *       { id: userId, input: data },
 *       {
 *         onSuccess: () => {
 *           toast.success('Cập nhật thành công!');
 *         },
 *         onError: (error) => {
 *           toast.error(error.message);
 *         },
 *       }
 *     );
 *   };
 *
 *   return <form onSubmit={handleSubmit}>...</form>;
 * }
 * ```
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UpdateUserInput }) => {
      return graphqlClient.request<{ updateUser: User }>(UPDATE_USER, { id, input });
    },
    onSuccess: (data, variables) => {
      // Cập nhật cache cho user detail
      queryClient.setQueryData(userKeys.detail(variables.id), { user: data.updateUser });

      // Invalidate list để refetch
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
    },
  });
}
