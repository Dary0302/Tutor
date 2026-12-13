import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { createApiClient } from '@/shared/api';

type Api = ReturnType<typeof createApiClient>;
export const invalidateRewards = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: ['gamification'] });

export function useRewards(api: Api, userId: string, role: 0 | 1) {
  const options = {
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    retry: false,
  } as const;
  const key = ['gamification', userId, role];
  const profile = useQuery({
    ...options,
    queryKey: [...key, 'me'],
    queryFn: ({ signal }) => api.rewards(signal),
  });
  const leaderboard = (group: 'mentors' | 'students') => ({
    ...options,
    queryKey: [...key, group],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.leaderboard(group, signal),
  });
  const mentors = useQuery(leaderboard('mentors'));
  const students = useQuery(leaderboard('students'));
  return { profile, mentors, students };
}
