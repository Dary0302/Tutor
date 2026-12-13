import { invalidateRewards } from '@/entities/gamification';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/entities/session';
import { ApiError } from '@/shared/api';

export function usePartners() {
  const { data, service } = useSession();
  return useQuery({
    queryKey: ['learning', data?.id, 'partners', data?.role],
    queryFn: ({ signal }) => service.api.partners(data?.role === 1, signal),
    enabled: !!data && data.role < 2,
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
    retry: false,
  });
}
export function useGoalAction() {
  const { data } = useSession();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    retry: false,
    onSuccess: () => invalidateRewards(cache),
    onSettled: () =>
      cache.invalidateQueries({ queryKey: ['learning', data?.id] }),
  });
}
export function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409)
      return 'Состояние изменилось или действие недоступно. Проверьте обновлённые данные.';
    if (error.status === 403 || error.status === 404)
      return 'Нет доступа или запись больше не существует.';
    return error.message;
  }
  return 'Запрос не выполнен. Проверьте подключение и повторите попытку.';
}
