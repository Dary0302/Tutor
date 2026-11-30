import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '@/test/mocks/server';
import { goalFixture, goalPairId, goalSkillId } from '@/test/fixtures/goals';
import { createApiClient } from './client';
const api = createApiClient();

it('normalizes numeric goal/task enums and preserves URL filters and lookup paging', async () => {
  server.use(
    http.get('*/api/goals', ({ request }) => {
      expect(new URL(request.url).searchParams.get('PairId')).toBe(goalPairId);
      return HttpResponse.json({
        items: [
          {
            ...goalFixture,
            status: 3,
            tasks: goalFixture.tasks.map((t) => ({ ...t, status: 2 })),
          },
        ],
        totalCount: 1,
        page: 2,
        pageSize: 10,
        totalPages: 2,
      });
    }),
  );
  const page = await api.goals({ PairId: goalPairId, Page: 2, PageSize: 10 });
  expect(page.items[0]?.status).toBe('PendingReview');
  expect(page.items[0]?.tasks[0]?.status).toBe('Completed');
});
it('reports malformed and failed responses without substituting data', async () => {
  server.use(
    http.get('*/api/goals/:id', () =>
      HttpResponse.json({ title: 'incomplete' }),
    ),
  );
  await expect(api.goal(goalFixture.id)).rejects.toThrow(
    'Сервер вернул некорректные данные целей.',
  );
  server.use(
    http.get('*/api/goals/:id', () =>
      HttpResponse.json({ detail: 'Цель недоступна.' }, { status: 403 }),
    ),
  );
  await expect(api.goal(goalFixture.id)).rejects.toMatchObject({
    status: 403,
    message: 'Цель недоступна.',
  });
});
it('uses the documented create/add/remove/complete/confirm/cancel HTTP contract', async () => {
  const calls: string[] = [];
  server.use(
    http.all('*/api/goals*', async ({ request }) => {
      calls.push(`${request.method} ${new URL(request.url).pathname}`);
      if (
        request.method === 'POST' &&
        new URL(request.url).pathname === '/api/goals'
      )
        expect(await request.json()).toMatchObject({
          pairId: goalPairId,
          skillId: goalSkillId,
          description: '',
        });
      if (request.method === 'PUT')
        expect(await request.json()).toEqual({ isCompleted: false });
      return request.method === 'DELETE' && !request.url.includes('/tasks/')
        ? new HttpResponse(null, { status: 204 })
        : HttpResponse.json(goalFixture);
    }),
  );
  await api.createGoal({
    pairId: goalPairId,
    skillId: goalSkillId,
    title: 'Цель',
    description: '',
    tasks: [{ name: 'Задача' }],
  });
  await api.addGoalTask(goalFixture.id, 'Задача');
  await api.removeGoalTask(goalFixture.id, goalFixture.tasks[0]!.id);
  await api.completeGoalTask(goalFixture.id, goalFixture.tasks[0]!.id, false);
  await api.confirmGoal(goalFixture.id);
  await api.cancelGoal(goalFixture.id);
  expect(calls).toHaveLength(6);
  expect(calls[3]).toContain('/completion');
  expect(calls[4]).toContain('/confirm');
});
