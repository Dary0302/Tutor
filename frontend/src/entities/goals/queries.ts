import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError } from '@/shared/api';
import type { createApiClient, CreateGoalInput, Goal } from '@/shared/api';
type Api = ReturnType<typeof createApiClient>;
const refresh = {
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
  retry: false,
} as const;
export function useGoals(
  api: Api,
  userId: string,
  pairId: string | undefined,
  page: number,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['goals', userId, 'list', pairId, page],
    queryFn: ({ signal }) =>
      api.goals(
        { Page: page, PageSize: 10, ...(pairId && { PairId: pairId }) },
        signal,
      ),
    enabled,
    ...refresh,
  });
}
export function useGoalProgress(
  api: Api,
  userId: string,
  pairId: string | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['goals', userId, 'progress', pairId],
    queryFn: ({ signal }) => api.goalProgress(pairId, signal),
    enabled,
    ...refresh,
  });
}
export function useGoalStudents(api: Api, userId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['goals', userId, 'students'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api.goalStudents({ Page: pageParam, PageSize: 100 }, signal),
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled,
    ...refresh,
  });
}
export function useGoalSkills(api: Api, userId: string, query: string) {
  return useInfiniteQuery({
    queryKey: ['goals', userId, 'skills', query],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api.goalSkills(
        { Page: pageParam, PageSize: 100, ...(query && { Query: query }) },
        signal,
      ),
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    ...refresh,
  });
}
export type GoalAction =
  | { type: 'create'; input: CreateGoalInput }
  | { type: 'add'; goalId: string; name: string }
  | { type: 'remove'; goalId: string; taskId: string }
  | { type: 'complete'; goalId: string; taskId: string; completed: boolean }
  | { type: 'confirm' | 'cancel'; goalId: string };
export function useGoalAction(api: Api, userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (action: GoalAction) => {
      switch (action.type) {
        case 'create':
          return api.createGoal(action.input);
        case 'add':
          return api.addGoalTask(action.goalId, action.name);
        case 'remove':
          return api.removeGoalTask(action.goalId, action.taskId);
        case 'complete':
          return api.completeGoalTask(
            action.goalId,
            action.taskId,
            action.completed,
          );
        case 'confirm':
          return api.confirmGoal(action.goalId);
        case 'cancel':
          return api.cancelGoal(action.goalId);
      }
    },
    retry: false,
    onSettled: () => client.invalidateQueries({ queryKey: ['goals', userId] }),
  });
}
export function goalError(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = Object.values(error.fields).flat();
    if (fields.length) return fields.join(' ');
    if (error.status === 403) return 'У вас нет права выполнять это действие.';
    if (error.status === 404)
      return 'Цель или пара наставничества больше недоступна.';
    if (
      error.status === 409 &&
      error.message === 'Не удалось выполнить запрос.'
    )
      return 'Изменение недоступно. Проверьте состояние цели и активность пары наставничества.';
    return error.message;
  }
  return 'Не удалось загрузить или сохранить данные. Попробуйте ещё раз.';
}
export const goalStatusLabel: Record<Goal['status'], string> = {
  Active: 'В работе',
  PendingReview: 'На проверке',
  Completed: 'Завершена',
  Cancelled: 'Отменена',
};
