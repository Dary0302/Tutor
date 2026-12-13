import { mentorQuestionnaireFixture } from '../fixtures/api';
import { http, HttpResponse } from 'msw';
import type { Goal } from '@/shared/api';
import { hasPair } from './applications';
const pairId = crypto.randomUUID(),
  studentId = crypto.randomUUID(),
  kotlinId = crypto.randomUUID(),
  skillId = crypto.randomUUID();
let current: Goal | undefined;
export function resetGoals() {
  current = undefined;
}
function skills({ request }: { request: Request }) {
  const params = new URL(request.url).searchParams;
  const query = params.get('Query')?.toLowerCase();
  const name =
    params.get('Page') === '2' || (query && 'kotlin'.includes(query))
      ? 'Kotlin'
      : 'TypeScript';
  return HttpResponse.json({
    items:
      !query || name.toLowerCase().includes(query)
        ? [{ id: name === 'Kotlin' ? kotlinId : skillId, name }]
        : [],
    totalPages: query ? 1 : 2,
  });
}
function task(name: string, position: number) {
  return { name, position, id: crypto.randomUUID(), status: 0 };
}
const result = () =>
  current
    ? HttpResponse.json(current)
    : new HttpResponse(null, { status: 404 });
export const goalHandlers = [
  http.get('*/api/skills', skills),
  http.get('*/api/goals/skills', skills),
  http.get('*/api/pairs', () =>
    HttpResponse.json(
      hasPair()
        ? [
            {
              id: pairId,
              partnerId: studentId,
              status: 'Active',
              profile: mentorQuestionnaireFixture,
            },
          ]
        : [],
    ),
  ),
  http.get('*/api/goals/students', () =>
    HttpResponse.json({
      items: hasPair() ? [{ pairId, studentId, firstName: 'Иван' }] : [],
      totalPages: 1,
    }),
  ),
  http.get('*/api/goals/progress', () => {
    const totalTasks = current?.tasks.length ?? 0,
      completedTasks = current?.tasks.filter((t) => t.status === 2).length ?? 0;
    return HttpResponse.json(
      current
        ? [
            {
              skillId: current.skillId,
              skillName: current.skillName,
              totalTasks,
              completedTasks,
              percentage: (100 * completedTasks) / totalTasks,
            },
          ]
        : [],
    );
  }),
  http.get('*/api/goals', () =>
    HttpResponse.json({ items: current ? [current] : [], totalPages: 1 }),
  ),
  http.get('*/api/goals/:id', result),
  http.post('*/api/goals', async ({ request }) => {
    const body = (await request.json()) as {
      title: string;
      description: string;
      pairId: string;
      skillId: string;
      tasks: { name: string }[];
    };
    if (
      body.pairId !== pairId ||
      (body.skillId !== skillId && body.skillId !== kotlinId)
    )
      return new HttpResponse(null, { status: 400 });
    current = {
      ...body,
      id: crypto.randomUUID(),
      skillName: body.skillId === kotlinId ? 'Kotlin' : 'TypeScript',
      status: 0,
      tasks: body.tasks.map((t, i) => task(t.name, i)),
    };
    return result();
  }),
  http.patch('*/api/goals/:id', async ({ request }) => {
    const body = (await request.json()) as {
      title: string;
      tasks: Record<string, string>;
    };
    if (current) {
      current.title = body.title;
      for (const t of current.tasks) t.name = body.tasks[t.id]!;
    }
    return result();
  }),
  http.delete('*/api/goals/:id', () => {
    current = undefined;
    return new HttpResponse(null, { status: 204 });
  }),
  http.post('*/api/goals/:id/tasks', async ({ request }) => {
    current?.tasks.push(
      task(
        ((await request.json()) as { name: string }).name,
        current.tasks.length,
      ),
    );
    return result();
  }),
  http.delete('*/api/goals/:id/tasks/:taskId', ({ params }) => {
    if (current)
      current.tasks = current.tasks.filter((t) => t.id !== params.taskId);
    return result();
  }),
  http.put(
    '*/api/goals/:id/tasks/:taskId/completion',
    async ({ params, request }) => {
      const t = current?.tasks.find((t) => t.id === params.taskId);
      if (current && t) {
        t.status = ((await request.json()) as { isCompleted: boolean })
          .isCompleted
          ? 2
          : 0;
        current.status = current.tasks.every((t) => t.status === 2) ? 3 : 0;
      }
      return result();
    },
  ),
  http.post('*/api/goals/:id/return', async ({ request }) => {
    const body = (await request.json()) as {
      comment: string;
      taskIds: string[];
    };
    if (current) {
      current.status = 0;
      current.reviewComment = body.comment;
      for (const t of current.tasks)
        if (body.taskIds.includes(t.id)) t.status = 0;
    }
    return result();
  }),
  http.post('*/api/goals/:id/confirm', () => {
    if (current) current.status = 1;
    return result();
  }),
];
