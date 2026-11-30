import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it, vi } from 'vitest';
import { renderPage } from '@/test/render';
import { server } from '@/test/mocks/server';
import { seedGoals } from '@/test/mocks/goals';
import {
  goalFixture,
  goalPairId,
  goalSkillId,
  goalStudent,
} from '@/test/fixtures/goals';
import { profiles } from '@/test/fixtures/api';

it('mentee sees all real goals and aggregate progress, with mentor selection disabled', async () => {
  server.use(
    http.get('*/api/goals', ({ request }) => {
      expect(new URL(request.url).searchParams.has('PairId')).toBe(false);
      return HttpResponse.json({
        items: [goalFixture],
        totalCount: 1,
        page: 1,
        pageSize: 10,
        totalPages: 1,
      });
    }),
  );
  renderPage('/goals?pair=ignored', 0);
  expect(
    await screen.findByRole('article', { name: goalFixture.title }),
  ).toBeVisible();
  expect(screen.getByLabelText('Наставник')).toBeDisabled();
  expect(screen.getByLabelText('Наставник')).toHaveTextContent(
    'Все наставники',
  );
  expect(
    await screen.findByRole('progressbar', { name: 'HTML' }),
  ).toHaveAttribute('value', '50');
  expect(
    screen.queryByRole('button', { name: 'Создать цель' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Удалить/ }),
  ).not.toBeInTheDocument();
});

it('supports create, add/remove, mentee complete/undo/review and mentor confirmation', async () => {
  seedGoals([]);
  const user = userEvent.setup();
  let view = renderPage('/goals', 1);
  await screen.findByRole('heading', { name: 'Новая цель' });
  await waitFor(() =>
    expect(screen.getByLabelText('Навык')).not.toBeDisabled(),
  );
  await user.click(screen.getByRole('button', { name: 'Создать цель' }));
  expect(await screen.findAllByText('Заполните поле.')).toHaveLength(3);
  await user.type(screen.getByLabelText('Название цели'), 'Изучить HTML');
  await user.selectOptions(screen.getByLabelText('Навык'), goalSkillId);
  await user.type(screen.getByLabelText('Задача 1'), 'Собрать страницу');
  await user.type(screen.getByLabelText('Задача 2'), 'Проверить семантику');
  await user.click(screen.getByRole('button', { name: 'Создать цель' }));
  let card = await screen.findByRole('article', { name: 'Изучить HTML' });
  expect(
    within(card).getByRole('checkbox', { name: 'Собрать страницу' }),
  ).toBeDisabled();
  await user.click(
    within(card).getByRole('button', { name: 'Добавить задачу' }),
  );
  await user.type(within(card).getByLabelText(/Новая задача/), 'Третья задача');
  await user.click(
    within(card).getByRole('button', { name: 'Сохранить задачу' }),
  );
  await within(card).findByLabelText('Третья задача');
  await user.click(
    within(card).getByRole('button', { name: 'Удалить задачу: Третья задача' }),
  );
  await waitFor(() =>
    expect(
      within(card).queryByLabelText('Третья задача'),
    ).not.toBeInTheDocument(),
  );
  expect(
    screen.getByRole('navigation', { name: 'Основная навигация' }),
  ).toHaveTextContent('Цели и прогресс');
  view.unmount();
  view = renderPage('/goals', 0);
  card = await screen.findByRole('article', { name: 'Изучить HTML' });
  await user.click(
    within(card).getByRole('checkbox', { name: 'Собрать страницу' }),
  );
  await waitFor(() =>
    expect(within(card).getByText('1 из 2 задач выполнено')).toBeVisible(),
  );
  await user.click(
    within(card).getByRole('button', {
      name: 'Выполнено: Проверить семантику',
    }),
  );
  await within(card).findByText('На проверке');
  await user.click(
    within(card).getByRole('checkbox', { name: 'Собрать страницу' }),
  );
  await within(card).findByText('В работе');
  await user.click(
    within(card).getByRole('checkbox', { name: 'Собрать страницу' }),
  );
  await within(card).findByText('На проверке');
  expect(screen.getByRole('progressbar', { name: 'HTML' })).toHaveAttribute(
    'value',
    '100',
  );
  view.unmount();
  view = renderPage('/goals', 1);
  card = await screen.findByRole('article', { name: 'Изучить HTML' });
  await user.click(
    within(card).getByRole('button', { name: 'Отметить цель выполненной' }),
  );
  await within(card).findByText('Завершена');
  expect(
    within(card).queryByRole('button', { name: /Удалить/ }),
  ).not.toBeInTheDocument();
  expect(
    within(card).getByRole('checkbox', { name: 'Собрать страницу' }),
  ).toBeDisabled();
  view.unmount();
});

it('protects the last task and confirms cancellation without changing data on dismiss', async () => {
  seedGoals([
    {
      ...goalFixture,
      tasks: [goalFixture.tasks[1]!],
      totalTasks: 1,
      completedTasks: 0,
    },
  ]);
  const user = userEvent.setup();
  renderPage('/goals', 1);
  const card = await screen.findByRole('article', { name: goalFixture.title });
  expect(
    within(card).getByRole('button', { name: /Удалить задачу:/ }),
  ).toBeDisabled();
  await user.click(within(card).getByRole('button', { name: /Удалить цель:/ }));
  await user.click(screen.getByRole('button', { name: 'Не удалять' }));
  expect(card).toBeVisible();
  await user.click(within(card).getByRole('button', { name: /Удалить цель:/ }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Удалить цель',
    }),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole('article', { name: goalFixture.title }),
    ).not.toBeInTheDocument(),
  );
  expect(
    await screen.findByText('Прогресс появится вместе с целями.'),
  ).toBeVisible();
});

it('restores student selection from URL and supports later lookup pages and goal pages', async () => {
  const second = {
    ...goalStudent,
    pairId: '77777777-7777-4777-8777-000000000002',
    firstName: 'Ольга',
  };
  const requests: string[] = [];
  server.use(
    http.get('*/api/goals/students', ({ request }) => {
      const page = Number(new URL(request.url).searchParams.get('Page'));
      return HttpResponse.json({
        items: [page === 1 ? goalStudent : second],
        totalCount: 101,
        page,
        pageSize: 100,
        totalPages: 2,
      });
    }),
    http.get('*/api/goals', ({ request }) => {
      requests.push(request.url);
      const p = new URL(request.url).searchParams;
      return HttpResponse.json({
        items: [{ ...goalFixture, title: `Цель страницы ${p.get('Page')}` }],
        totalCount: 20,
        page: Number(p.get('Page')),
        pageSize: 10,
        totalPages: 2,
      });
    }),
  );
  const user = userEvent.setup();
  const view = renderPage(`/goals?pair=${goalPairId}&page=2`, 1);
  await screen.findByRole('article', { name: 'Цель страницы 2' });
  expect(screen.getByLabelText('Подопечный')).toHaveValue(goalPairId);
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  await screen.findByRole('article', { name: 'Цель страницы 1' });
  await user.click(
    screen.getByRole('button', { name: 'Загрузить ещё подопечных' }),
  );
  await screen.findByRole('option', { name: 'Ольга Иванова' });
  await user.selectOptions(screen.getByLabelText('Подопечный'), second.pairId);
  await waitFor(() =>
    expect(view.router.state.location.search).toBe(`?pair=${second.pairId}`),
  );
  await waitFor(() =>
    expect(requests.at(-1)).toContain(`PairId=${second.pairId}`),
  );
});

it('shows empty students and rejects inaccessible pair URLs', async () => {
  server.use(
    http.get('*/api/goals/students', () =>
      HttpResponse.json({
        items: [],
        page: 1,
        pageSize: 100,
        totalCount: 0,
        totalPages: 0,
      }),
    ),
  );
  let view = renderPage('/goals', 1);
  expect(
    await screen.findByRole('heading', {
      name: 'Пока нет активных подопечных',
    }),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Создать цель' }),
  ).not.toBeInTheDocument();
  view.unmount();
  view = renderPage(`/goals?pair=${goalPairId}`, 1);
  expect(
    await screen.findByRole('heading', {
      name: 'Пара наставничества недоступна',
    }),
  ).toBeVisible();
  view.unmount();
});

it.each([403, 404, 409, 500])(
  'shows mutation error %s and preserves task input',
  async (status) => {
    server.use(
      http.post('*/api/goals/:id/tasks', () =>
        HttpResponse.json(
          { detail: 'Не удалось добавить задачу.' },
          { status },
        ),
      ),
    );
    const user = userEvent.setup();
    renderPage('/goals', 1);
    const card = await screen.findByRole('article', {
      name: goalFixture.title,
    });
    await user.click(
      within(card).getByRole('button', { name: 'Добавить задачу' }),
    );
    const input = within(card).getByLabelText(/Новая задача/);
    await user.type(input, 'Сохранить мой текст');
    await user.click(
      within(card).getByRole('button', { name: 'Сохранить задачу' }),
    );
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(input).toHaveValue('Сохранить мой текст');
    expect(card).toHaveTextContent('1 из 2 задач выполнено');
  },
);

it('keeps create inputs after server validation and can retry a failed list', async () => {
  let failure = true;
  server.use(
    http.get('*/api/goals', () =>
      failure
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json({
            items: [],
            totalCount: 0,
            page: 1,
            pageSize: 10,
            totalPages: 0,
          }),
    ),
    http.post('*/api/goals', () =>
      HttpResponse.json(
        { errors: { Title: ['Проверьте название.'] } },
        { status: 422 },
      ),
    ),
  );
  const user = userEvent.setup();
  renderPage('/goals', 1);
  await screen.findByRole('alert');
  failure = false;
  await user.click(screen.getByRole('button', { name: 'Повторить' }));
  await screen.findByRole('heading', { name: 'Пока нет целей' });
  await user.type(screen.getByLabelText('Название цели'), 'Не потерять');
  await user.selectOptions(screen.getByLabelText('Навык'), goalSkillId);
  await user.type(screen.getByLabelText('Задача 1'), 'Одна');
  await user.click(
    screen.getByRole('button', { name: 'Убрать задачу 2 из новой цели' }),
  );
  await user.click(screen.getByRole('button', { name: 'Создать цель' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Проверьте название.',
  );
  expect(screen.getByLabelText('Название цели')).toHaveValue('Не потерять');
});

it('supports skill selection, pagination and lookup errors without a search field', async () => {
  let fail = true;
  server.use(
    http.get('*/api/goals/skills', ({ request }) => {
      if (fail) return HttpResponse.json({}, { status: 500 });
      const p = new URL(request.url).searchParams;
      const page = Number(p.get('Page'));
      return HttpResponse.json({
        items: [
          {
            id:
              page === 1 ? goalSkillId : '88888888-8888-4888-8888-000000000002',
            name: page === 1 ? 'HTML' : 'CSS',
          },
        ],
        totalCount: 101,
        page,
        pageSize: 100,
        totalPages: 2,
      });
    }),
  );
  const user = userEvent.setup();
  renderPage('/goals', 1);
  await screen.findByRole('alert');
  fail = false;
  await user.click(screen.getByRole('button', { name: 'Повторить' }));
  await user.click(
    await screen.findByRole('button', { name: 'Загрузить ещё навыки' }),
  );
  await screen.findByRole('option', { name: 'CSS' });
  expect(
    screen.queryByRole('searchbox', { name: 'Поиск навыка' }),
  ).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Навык'), goalSkillId);
  expect(screen.getByLabelText('Навык')).toHaveValue(goalSkillId);
});

it('does not request goals for curator and redirects guests', async () => {
  const load = vi.fn(() => HttpResponse.json({}));
  server.use(http.get('*/api/goals', load));
  let view = renderPage('/goals', 2);
  await screen.findByRole('heading', { name: 'Доступ запрещён' });
  expect(load).not.toHaveBeenCalled();
  view.unmount();
  view = renderPage('/goals');
  await screen.findByRole('heading', { name: 'Вход' });
  expect(load).not.toHaveBeenCalled();
  view.unmount();
});

it('refreshes cross-user data and prevents duplicate in-flight completion', async () => {
  let resolve: (() => void) | undefined;
  const gate = new Promise<void>((r) => {
    resolve = r;
  });
  const completed = vi.fn();
  server.use(
    http.put('*/api/goals/:goalId/tasks/:taskId/completion', async () => {
      completed();
      await gate;
      return HttpResponse.json({
        ...goalFixture,
        status: 'PendingReview',
        completedTasks: 2,
        tasks: goalFixture.tasks.map((t) => ({ ...t, status: 'Completed' })),
      });
    }),
  );
  const view = renderPage('/goals', 0);
  const task = await screen.findByRole('checkbox', {
    name: 'Добавить форму фильтрации',
  });
  fireEvent.click(task);
  await waitFor(() => expect(task).toBeDisabled());
  fireEvent.click(task);
  expect(completed).toHaveBeenCalledTimes(1);
  seedGoals([
    {
      ...goalFixture,
      status: 'PendingReview',
      completedTasks: 2,
      tasks: goalFixture.tasks.map((t) => ({ ...t, status: 'Completed' })),
    },
  ]);
  await act(async () => {
    resolve?.();
  });
  await screen.findByText('На проверке');
  seedGoals([{ ...goalFixture, title: 'Обновлено другим участником' }]);
  await act(async () => {
    await view.client.invalidateQueries({ queryKey: ['goals'] });
  });
  await screen.findByRole('article', { name: 'Обновлено другим участником' });
});

it('does not show cached goals from another account while the next account loads', async () => {
  let calls = 0;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get('*/api/goals', async () => {
      calls++;
      if (calls > 1) await gate;
      return HttpResponse.json({
        items: [
          {
            ...goalFixture,
            title:
              calls === 1 ? 'Цель первого аккаунта' : 'Цель второго аккаунта',
          },
        ],
        totalCount: 1,
        page: 1,
        pageSize: 10,
        totalPages: 1,
      });
    }),
  );
  const view = renderPage('/goals', 0);
  await screen.findByRole('article', { name: 'Цель первого аккаунта' });
  act(() => {
    view.client.setQueryData(['session'], profiles[1]);
  });
  await waitFor(() => expect(calls).toBe(2));
  expect(
    screen.queryByRole('article', { name: 'Цель первого аккаунта' }),
  ).not.toBeInTheDocument();
  await act(async () => {
    release?.();
  });
  await screen.findByRole('article', { name: 'Цель второго аккаунта' });
});

it('enforces task and input limits and shows failed cancellation inside its dialog', async () => {
  const tasks = Array.from({ length: 100 }, (_, index) => ({
    ...goalFixture.tasks[1]!,
    id: crypto.randomUUID(),
    name: `Задача ограничения ${index + 1}`,
    position: index,
  }));
  seedGoals([{ ...goalFixture, tasks, totalTasks: 100, completedTasks: 0 }]);
  server.use(
    http.delete('*/api/goals/:id', () =>
      HttpResponse.json(
        { detail: 'Изменения доступны только в активной паре.' },
        { status: 409 },
      ),
    ),
  );
  const user = userEvent.setup();
  renderPage('/goals', 1);
  const card = await screen.findByRole('article', { name: goalFixture.title });
  expect(
    within(card).getByRole('button', { name: 'Добавить задачу' }),
  ).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Название цели'), {
    target: { value: 'x'.repeat(256) },
  });
  await user.click(screen.getByRole('button', { name: 'Создать цель' }));
  expect(await screen.findByText('Не более 255 символов.')).toBeVisible();
  await user.click(within(card).getByRole('button', { name: /Удалить цель:/ }));
  const dialog = screen.getByRole('dialog');
  await user.click(
    within(dialog).getByRole('button', { name: 'Удалить цель' }),
  );
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Изменения доступны только в активной паре.',
  );
  expect(card).toBeInTheDocument();
});

it('keeps the default pair and draft when a lookup refresh inserts another first student', async () => {
  const user = userEvent.setup();
  const view = renderPage('/goals', 1);
  await screen.findByRole('article', { name: goalFixture.title });
  await waitFor(() =>
    expect(view.router.state.location.search).toBe(`?pair=${goalPairId}`),
  );
  await user.type(
    screen.getByLabelText('Название цели'),
    'Сохранить черновик пары',
  );
  server.use(
    http.get('*/api/goals/students', () =>
      HttpResponse.json({
        items: [
          {
            ...goalStudent,
            pairId: '77777777-7777-4777-8777-000000000002',
            firstName: 'Алексей',
          },
          goalStudent,
        ],
        totalCount: 2,
        page: 1,
        pageSize: 100,
        totalPages: 1,
      }),
    ),
  );
  await act(async () => {
    await view.client.invalidateQueries({ queryKey: ['goals'] });
  });
  expect(screen.getByLabelText('Подопечный')).toHaveValue(goalPairId);
  expect(screen.getByLabelText('Название цели')).toHaveValue(
    'Сохранить черновик пары',
  );
});
