import { http, HttpResponse } from 'msw';
import type { Goal, CreateGoalInput } from '@/shared/api';
import {
  goalFixture,
  goalPairId,
  goalSkillId,
  goalStudent,
} from '../fixtures/goals';

let state: Goal[] = [structuredClone(goalFixture)];
const persistent = import.meta.env.DEV && !import.meta.env.TEST;
function read(): Goal[] {
  return persistent
    ? (JSON.parse(
        sessionStorage.getItem('kurator.mock.goals') ??
          JSON.stringify([goalFixture]),
      ) as Goal[])
    : state;
}
function save(items: Goal[]) {
  state = items;
  if (persistent)
    sessionStorage.setItem('kurator.mock.goals', JSON.stringify(items));
}
export function resetGoals() {
  save([structuredClone(goalFixture)]);
}
export function seedGoals(items: Goal[]) {
  save(structuredClone(items));
}
function page<T>(items: T[], request: Request) {
  const p = new URL(request.url).searchParams;
  const number = Number(p.get('Page') ?? 1),
    size = Number(p.get('PageSize') ?? 10);
  return {
    items: items.slice((number - 1) * size, number * size),
    totalCount: items.length,
    page: number,
    pageSize: size,
    totalPages: Math.ceil(items.length / size),
  };
}
function recount(goal: Goal) {
  goal.totalTasks = goal.tasks.length;
  goal.completedTasks = goal.tasks.filter(
    (t) => t.status === 'Completed',
  ).length;
  goal.status =
    goal.completedTasks === goal.totalTasks && goal.totalTasks > 0
      ? 'PendingReview'
      : 'Active';
  return goal;
}
const denied = () =>
  HttpResponse.json({ detail: 'Изменение недоступно.' }, { status: 409 });
export const goalHandlers = [
  http.get('*/api/goals/students', ({ request }) =>
    HttpResponse.json(page([goalStudent], request)),
  ),
  http.get('*/api/goals/skills', ({ request }) => {
    const q =
      new URL(request.url).searchParams.get('Query')?.toLocaleLowerCase() ?? '';
    return HttpResponse.json(
      page(
        [{ id: goalSkillId, name: 'HTML' }].filter((s) =>
          s.name.toLocaleLowerCase().includes(q),
        ),
        request,
      ),
    );
  }),
  http.get('*/api/goals/progress', ({ request }) => {
    const pair = new URL(request.url).searchParams.get('PairId');
    const groups = new Map<
      string,
      {
        skillId: string;
        skillName: string;
        totalTasks: number;
        completedTasks: number;
        percentage: number;
      }
    >();
    for (const goal of read().filter(
      (g) => g.status !== 'Cancelled' && (!pair || g.pairId === pair),
    )) {
      const item = groups.get(goal.skillId) ?? {
        skillId: goal.skillId,
        skillName: goal.skillName,
        totalTasks: 0,
        completedTasks: 0,
        percentage: 0,
      };
      item.totalTasks += goal.totalTasks;
      item.completedTasks += goal.completedTasks;
      item.percentage = item.totalTasks
        ? Math.round((100 * item.completedTasks) / item.totalTasks)
        : 0;
      groups.set(goal.skillId, item);
    }
    return HttpResponse.json([...groups.values()]);
  }),
  http.get('*/api/goals', ({ request }) => {
    const pair = new URL(request.url).searchParams.get('PairId');
    return HttpResponse.json(
      page(
        read().filter(
          (g) => g.status !== 'Cancelled' && (!pair || g.pairId === pair),
        ),
        request,
      ),
    );
  }),
  http.get('*/api/goals/:goalId', ({ params }) => {
    const goal = read().find((g) => g.id === params.goalId);
    return goal
      ? HttpResponse.json(goal)
      : new HttpResponse(null, { status: 404 });
  }),
  http.post('*/api/goals', async ({ request }) => {
    const body = (await request.json()) as CreateGoalInput;
    const goal: Goal = {
      ...structuredClone(goalFixture),
      id: crypto.randomUUID(),
      title: body.title ?? '',
      pairId: body.pairId ?? goalPairId,
      skillId: body.skillId ?? goalSkillId,
      description: body.description ?? '',
      createdAt: new Date().toISOString(),
      completedTasks: 0,
      status: 'Active',
      totalTasks: body.tasks?.length ?? 0,
      tasks: (body.tasks ?? []).map((t, i) => ({
        id: crypto.randomUUID(),
        name: t.name ?? '',
        position: i,
        status: 'Pending',
        completedAt: null,
      })),
    };
    save([goal, ...read()]);
    return HttpResponse.json(goal);
  }),
  http.all('*/api/goals/:goalId/*', async ({ params, request }) => {
    const items = read();
    const goal = items.find((g) => g.id === params.goalId);
    if (!goal) return new HttpResponse(null, { status: 404 });
    if (goal.status === 'Completed' || goal.status === 'Cancelled')
      return denied();
    const segments = new URL(request.url).pathname.split('/');
    if (segments.at(-1) === 'confirm') {
      if (goal.status !== 'PendingReview') return denied();
      goal.status = 'Completed';
      goal.closedAt = new Date().toISOString();
    } else if (request.method === 'POST') {
      const body = (await request.json()) as { name: string };
      goal.tasks.push({
        id: crypto.randomUUID(),
        name: body.name,
        position: goal.tasks.length,
        status: 'Pending',
        completedAt: null,
      });
      recount(goal);
    } else {
      const id = segments[5];
      const task = goal.tasks.find((t) => t.id === id);
      if (!task) return new HttpResponse(null, { status: 404 });
      if (request.method === 'DELETE') {
        if (goal.tasks.length === 1) return denied();
        goal.tasks = goal.tasks.filter((t) => t.id !== id);
      } else {
        const body = (await request.json()) as { isCompleted: boolean };
        task.status = body.isCompleted ? 'Completed' : 'Pending';
        task.completedAt = body.isCompleted ? new Date().toISOString() : null;
      }
      recount(goal);
    }
    save(items);
    return HttpResponse.json(goal);
  }),
  http.delete('*/api/goals/:goalId', ({ params }) => {
    save(read().filter((g) => g.id !== params.goalId));
    return new HttpResponse(null, { status: 204 });
  }),
];
