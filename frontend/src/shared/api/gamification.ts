import type { Client } from 'openapi-fetch';
import { z } from 'zod';
import type { paths } from './generated/schema';
import { decodeResponse } from './runtime';

const points = z.int().nonnegative();
const rank = z.int().positive();
const profile = z.object({
  points,
  rank: rank.nullish(),
  catalog: z.array(
    z.object({
      code: z.string().min(1),
      title: z.string().min(1),
      description: z.string(),
      earned: z.boolean(),
    }),
  ),
});
const leaders = z.array(
  z.object({
    userId: z.uuid(),
    firstName: z.string().trim().nullish(),
    lastName: z.string().trim().nullish(),
    points,
    rank,
  }),
);

export function gamificationApi(client: Client<paths>) {
  return {
    async rewards(signal: AbortSignal) {
      const r = await client.GET('/api/gamification/me', {
        signal,
        parseAs: 'text',
      });
      return profile.parse(decodeResponse(r.response, r.data ?? r.error));
    },
    async leaderboard(group: 'mentors' | 'students', signal: AbortSignal) {
      const path =
        group === 'mentors'
          ? '/api/gamification/leaderboards/mentors'
          : '/api/gamification/leaderboards/students';
      const r = await client.GET(path, {
        params: { query: { Limit: 3 } },
        signal,
        parseAs: 'text',
      });
      return leaders.parse(decodeResponse(r.response, r.data ?? r.error));
    },
  };
}
