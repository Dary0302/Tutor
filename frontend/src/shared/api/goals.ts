import type { Client } from 'openapi-fetch';
import { z } from 'zod';
import type { paths, components } from './generated/schema';
import { decodeResponse, enumeration } from './runtime';

const id = z.uuid();
const person = {
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
};
const skill = z.object({ id, name: z.string() });
const goal = z.object({
  id,
  pairId: id,
  title: z.string(),
  description: z.string().nullish(),
  skillId: id,
  skillName: z.string(),
  status: enumeration(['Active', 'Completed', 'Cancelled', 'PendingReview']),
  reviewComment: z.string().nullish(),
  tasks: z.array(
    z.object({
      id,
      name: z.string(),
      position: z.number(),
      status: enumeration(['Pending', 'InProgress', 'Completed']),
    }),
  ),
});
const progress = z.object({
  skillId: id,
  skillName: z.string(),
  totalTasks: z.number(),
  completedTasks: z.number(),
  percentage: z.number(),
});
const pair = z.object({
  id,
  partnerId: id,
  status: enumeration(['Active', 'Completed', 'Terminated']),
  profile: z.object(person).nullish(),
});
const student = z.object({ pairId: id, studentId: id, ...person });
const page = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    totalPages: z.number().int().nonnegative(),
  });
export type Goal = z.infer<typeof goal>;
export type Skill = z.infer<typeof skill>;
type DTO = components['schemas'];
type Result = { response: Response; data?: unknown; error?: unknown };
const decode = (r: Result) => decodeResponse(r.response, r.data ?? r.error);
export function goalApi(client: Client<paths>) {
  return {
    async skills(
      query: string,
      index: number,
      forGoals: boolean,
      signal: AbortSignal,
    ) {
      const params = { query: { Query: query, Page: index, PageSize: 10 } };
      const r = forGoals
        ? await client.GET('/api/goals/skills', {
            params,
            signal,
            parseAs: 'text',
          })
        : await client.GET('/api/skills', { params, signal, parseAs: 'text' });
      return page(skill).parse(decode(r));
    },
    async partners(mentor: boolean, signal: AbortSignal) {
      if (!mentor) {
        const r = await client.GET('/api/pairs', { signal, parseAs: 'text' });
        return z
          .array(pair)
          .parse(decode(r))
          .filter((p) => p.status === 0)
          .map((p) => ({
            pairId: p.id,
            firstName: p.profile?.firstName,
            lastName: p.profile?.lastName,
          }));
      }
      const items: z.infer<typeof student>[] = [];
      for (let index = 1; ; index++) {
        const r = await client.GET('/api/goals/students', {
          signal,
          params: { query: { Page: index, PageSize: 10 } },
          parseAs: 'text',
        });
        const data = page(student).parse(decode(r));
        items.push(...data.items);
        if (index >= data.totalPages || !data.items.length) return items;
      }
    },
    async currentGoal(pairId: string, signal: AbortSignal) {
      for (const Status of [0, 3] as const) {
        const r = await client.GET('/api/goals', {
          params: { query: { PairId: pairId, Status, Page: 1, PageSize: 1 } },
          signal,
          parseAs: 'text',
        });
        const item = page(
          goal.refine((g) => g.pairId === pairId && g.status === Status),
        ).parse(decode(r)).items[0];
        if (item) return item;
      }
      return null;
    },
    async goals(pairId: string, index: number, signal: AbortSignal) {
      const r = await client.GET('/api/goals', {
        params: { query: { PairId: pairId, Page: index, PageSize: 10 } },
        signal,
        parseAs: 'text',
      });
      return page(goal.refine((item) => item.pairId === pairId)).parse(
        decode(r),
      );
    },
    async goal(goalId: string, signal: AbortSignal) {
      return goal.parse(
        decode(
          await client.GET('/api/goals/{goalId}', {
            params: { path: { goalId } },
            signal,
            parseAs: 'text',
          }),
        ),
      );
    },
    async progress(pairId: string, signal: AbortSignal) {
      return z.array(progress).parse(
        decode(
          await client.GET('/api/goals/progress', {
            params: { query: { PairId: pairId } },
            signal,
            parseAs: 'text',
          }),
        ),
      );
    },
    async createGoal(body: DTO['CreateGoalRequest']) {
      return goal.parse(
        decode(await client.POST('/api/goals', { body, parseAs: 'text' })),
      );
    },
    async editGoal(goalId: string, body: DTO['EditGoal']) {
      return goal.parse(
        decode(
          await client.PATCH('/api/goals/{goalId}', {
            params: { path: { goalId } },
            body,
            parseAs: 'text',
          }),
        ),
      );
    },
    async cancelGoal(goalId: string) {
      decode(
        await client.DELETE('/api/goals/{goalId}', {
          params: { path: { goalId } },
          parseAs: 'text',
        }),
      );
    },
    async addTask(goalId: string, name: string) {
      return goal.parse(
        decode(
          await client.POST('/api/goals/{goalId}/tasks', {
            params: { path: { goalId } },
            body: { name },
            parseAs: 'text',
          }),
        ),
      );
    },
    async removeTask(goalId: string, taskId: string) {
      return goal.parse(
        decode(
          await client.DELETE('/api/goals/{goalId}/tasks/{taskId}', {
            params: { path: { goalId, taskId } },
            parseAs: 'text',
          }),
        ),
      );
    },
    async completeTask(goalId: string, taskId: string, isCompleted: boolean) {
      return goal.parse(
        decode(
          await client.PUT('/api/goals/{goalId}/tasks/{taskId}/completion', {
            params: { path: { goalId, taskId } },
            body: { isCompleted },
            parseAs: 'text',
          }),
        ),
      );
    },
    async confirmGoal(goalId: string) {
      return goal.parse(
        decode(
          await client.POST('/api/goals/{goalId}/confirm', {
            params: { path: { goalId } },
            parseAs: 'text',
          }),
        ),
      );
    },
    async returnGoal(goalId: string, comment: string, taskIds: string[]) {
      return goal.parse(
        decode(
          await client.POST('/api/goals/{goalId}/return', {
            params: { path: { goalId } },
            body: { comment, taskIds },
            parseAs: 'text',
          }),
        ),
      );
    },
  };
}
