import type { Client } from 'openapi-fetch';
import type { paths, components } from './generated/schema';
import { ApiError, decodeResponse } from './runtime';
import {
  goalSchema,
  goalPageSchema,
  goalStudentSchema,
  goalSkillSchema,
  goalProgressSchema,
} from './goals-runtime';
import { z } from 'zod';

export type CreateGoalInput = components['schemas']['CreateGoalRequest'];
export type GoalListQuery = NonNullable<
  paths['/api/goals']['get']['parameters']['query']
>;
type PageQuery = { Page: number; PageSize: number };
function parse<T>(
  response: Response,
  source: unknown,
  schema: z.ZodType<T>,
): T {
  const result = schema.safeParse(decodeResponse(response, source));
  if (!result.success)
    throw new ApiError(
      response.status,
      'Сервер вернул некорректные данные целей.',
    );
  return result.data;
}
export function createGoalsApi(client: Client<paths>) {
  return {
    async goals(query: GoalListQuery, signal?: AbortSignal) {
      const r = await client.GET('/api/goals', {
        params: { query },
        ...(signal && { signal }),
        parseAs: 'text',
      });
      return parse(r.response, r.data ?? r.error, goalPageSchema(goalSchema));
    },
    async goal(id: string, signal?: AbortSignal) {
      const r = await client.GET('/api/goals/{goalId}', {
        params: { path: { goalId: id } },
        ...(signal && { signal }),
        parseAs: 'text',
      });
      return parse(r.response, r.data ?? r.error, goalSchema);
    },
    async goalStudents(query: PageQuery, signal?: AbortSignal) {
      const r = await client.GET('/api/goals/students', {
        params: { query },
        ...(signal && { signal }),
        parseAs: 'text',
      });
      return parse(
        r.response,
        r.data ?? r.error,
        goalPageSchema(goalStudentSchema),
      );
    },
    async goalSkills(
      query: PageQuery & { Query?: string },
      signal?: AbortSignal,
    ) {
      const r = await client.GET('/api/goals/skills', {
        params: { query },
        ...(signal && { signal }),
        parseAs: 'text',
      });
      return parse(
        r.response,
        r.data ?? r.error,
        goalPageSchema(goalSkillSchema),
      );
    },
    async goalProgress(pairId?: string, signal?: AbortSignal) {
      const r = await client.GET('/api/goals/progress', {
        params: { query: { ...(pairId && { PairId: pairId }) } },
        ...(signal && { signal }),
        parseAs: 'text',
      });
      return parse(r.response, r.data ?? r.error, goalProgressSchema);
    },
    async createGoal(body: CreateGoalInput) {
      const r = await client.POST('/api/goals', { body, parseAs: 'text' });
      return parse(r.response, r.data ?? r.error, goalSchema);
    },
    async addGoalTask(goalId: string, name: string) {
      const r = await client.POST('/api/goals/{goalId}/tasks', {
        params: { path: { goalId } },
        body: { name },
        parseAs: 'text',
      });
      return parse(r.response, r.data ?? r.error, goalSchema);
    },
    async removeGoalTask(goalId: string, taskId: string) {
      const r = await client.DELETE('/api/goals/{goalId}/tasks/{taskId}', {
        params: { path: { goalId, taskId } },
        parseAs: 'text',
      });
      return parse(r.response, r.data ?? r.error, goalSchema);
    },
    async completeGoalTask(
      goalId: string,
      taskId: string,
      isCompleted: boolean,
    ) {
      const r = await client.PUT(
        '/api/goals/{goalId}/tasks/{taskId}/completion',
        {
          params: { path: { goalId, taskId } },
          body: { isCompleted },
          parseAs: 'text',
        },
      );
      return parse(r.response, r.data ?? r.error, goalSchema);
    },
    async confirmGoal(goalId: string) {
      const r = await client.POST('/api/goals/{goalId}/confirm', {
        params: { path: { goalId } },
        parseAs: 'text',
      });
      return parse(r.response, r.data ?? r.error, goalSchema);
    },
    async cancelGoal(goalId: string) {
      const r = await client.DELETE('/api/goals/{goalId}', {
        params: { path: { goalId } },
        parseAs: 'text',
      });
      decodeResponse(r.response, r.data ?? r.error);
    },
  };
}
