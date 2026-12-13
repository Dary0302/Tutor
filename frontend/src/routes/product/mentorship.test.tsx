import { it, expect } from 'vitest';
import { act, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderPage } from '@/test/render';
import { server } from '@/test/mocks/server';
import { setupPairs } from '@/test/mocks/mentorship';
import { seedMeeting } from '@/test/mocks/schedule';

it('opens the actual student from a session and falls back to the newest pending review', async () => {
  const { first } = setupPairs(true);
  const meeting = seedMeeting({ pairId: first.id });
  const statuses: string[] = [];
  server.use(
    http.get('*/api/goals', ({ request }) => {
      const q = new URL(request.url).searchParams;
      const status = q.get('Status')!;
      statuses.push(status);
      if (q.get('PairId') !== first.id || q.get('PageSize') !== '1')
        return new HttpResponse(null, { status: 400 });
      return HttpResponse.json({
        totalPages: 1,
        items:
          status === '3'
            ? [
                {
                  id: crypto.randomUUID(),
                  pairId: first.id,
                  title: 'Компоненты',
                  skillId: crypto.randomUUID(),
                  skillName: 'React',
                  status: 'PendingReview',
                  tasks: [
                    {
                      id: crypto.randomUUID(),
                      position: 0,
                      name: 'Пример',
                      status: 'Completed',
                    },
                  ],
                },
              ]
            : [],
      });
    }),
  );
  const { router } = renderPage('/session?id=' + meeting.id, 1);
  await userEvent.click(await screen.findByText('Открыть профиль'));
  expect(await screen.findByText('Анна Иванова')).toBeVisible();
  expect(screen.getByText('Пн 18:00–19:00')).toBeVisible();
  expect(await screen.findByText('1 из 1 задач выполнено')).toBeVisible();
  expect(statuses).toEqual(['0', '3']);
  expect(router.state.location.search).toContain(first.id);
  expect(screen.getByText('Написать')).toHaveAttribute(
    'href',
    '/chat?id=' + first.id,
  );
});
it.each([0, 1])(
  'ends a pair for role %s and keeps read-only history',
  async (role) => {
    const { first, submitted } = setupPairs(!!role);
    const user = userEvent.setup();
    const view = renderPage('/partners', role);
    await user.click(
      (await screen.findAllByText('Завершить наставничество'))[0]!,
    );
    await user.selectOptions(
      await screen.findByLabelText('Причина завершения *'),
      String(role),
    );
    await user.type(screen.getByLabelText('Комментарий'), 'Спасибо');
    await user.click(
      screen.getByRole('button', { name: 'Завершить наставничество' }),
    );
    await screen.findByText('Наставничество завершено');
    expect(submitted).toEqual([{ reason: role, comment: 'Спасибо' }]);
    await user.click(screen.getByText('Открыть переписку'));
    await screen.findByText(/Переписка доступна только/);
    expect(screen.queryByLabelText('Сообщение')).toBeNull();
    if (!role) {
      await user.click(screen.getByText('Оставить отзыв'));
      const groups = await screen.findAllByRole('group');
      for (const group of groups.filter((g) =>
        g.querySelector(':scope > legend'),
      ))
        await user.click(within(group).getByLabelText('4'));
      await user.click(screen.getByText('Отправить отзыв'));
      await screen.findByText('Отзыв отправлен');
      expect(submitted[1]).toEqual({
        usefulness: 4,
        communication: 4,
        punctuality: 4,
        comment: null,
      });
    } else expect(screen.queryByText('Оставить отзыв')).toBeNull();
    view.unmount();
    renderPage('/partners', role);
    await screen.findByText(/Действующие .* · 1/);
    expect(
      screen.queryByText(
        first.profile.firstName + ' ' + first.profile.lastName,
      ),
    ).toBeNull();
  },
);
it('keeps drafts separate on failures and loads older messages and replies without duplicates', async () => {
  const { first, second } = setupPairs();
  const message = (text: string) => ({
    id: crypto.randomUUID(),
    pairId: first.id,
    authorId: first.partnerId,
    createdAt: new Date().toISOString(),
    text,
  });
  first.messages.push(
    ...Array.from({ length: 51 }, (_, i) => message('Текст ' + i)),
  );
  const user = userEvent.setup();
  const { client } = renderPage('/chat?id=' + first.id, 0);
  await user.click(await screen.findByText('Загрузить предыдущие'));
  expect(await screen.findByText('Текст 50')).toBeVisible();
  server.use(
    http.post(
      '*/api/chats/:id/messages',
      () => new HttpResponse(null, { status: 500 }),
      { once: true },
    ),
  );
  await user.type(screen.getByLabelText('Сообщение'), 'Мой черновик');
  await user.click(screen.getByText('Отправить'));
  await screen.findByRole('alert');
  await user.type(screen.getByLabelText('Поиск по имени'), 'мар');
  await user.click(screen.getByText('Мария Петрова'));
  expect(screen.getByLabelText('Сообщение')).toHaveValue('');
  await user.clear(screen.getByLabelText('Поиск по имени'));
  await user.click(screen.getByText('Александр Иванов'));
  expect(screen.getByLabelText('Сообщение')).toHaveValue('Мой черновик');
  await user.click(screen.getByText('Отправить'));
  await waitFor(() => expect(first.messages[0]?.text).toBe('Мой черновик'));
  expect(second.messages).toHaveLength(0);
  first.messages.unshift(message('Ответ'));
  await act(() => client.invalidateQueries({ queryKey: ['chats'] }));
  const chat = within(screen.getByRole('article'));
  expect(await chat.findByText('Ответ')).toBeVisible();
  expect(chat.getAllByText('Мой черновик')).toHaveLength(1);
});
it('rejects stale or inaccessible links without switching users', async () => {
  setupPairs();
  const view = renderPage('/chat?id=0', 0);
  await screen.findByText('Диалог недоступен.');
  expect(screen.queryByLabelText('Сообщение')).toBeNull();
  view.unmount();
  renderPage('/student?id=' + crypto.randomUUID(), 1);
  expect(
    await screen.findByText('Запись недоступна или не найдена.'),
  ).toBeVisible();
});
it('handles another participant closing the pair while the form is open', async () => {
  const { first } = setupPairs();
  renderPage('/finish?id=' + first.id, 0);
  await userEvent.selectOptions(
    await screen.findByLabelText('Причина завершения *'),
    '2',
  );
  first.status = 2;
  await userEvent.click(
    screen.getByRole('button', { name: 'Завершить наставничество' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Состояние пары изменилось',
  );
  expect(
    screen.queryByRole('button', { name: 'Завершить наставничество' }),
  ).toBeNull();
});
it('reports a duplicate review', async () => {
  const { first } = setupPairs();
  first.status = 1;
  server.use(
    http.post(
      '*/api/pairs/:id/review',
      () => new HttpResponse(null, { status: 409 }),
    ),
  );
  renderPage('/review?id=' + first.id, 0);
  await screen.findByText('Оцените работу наставника');
  for (const radio of screen.getAllByLabelText('5'))
    await userEvent.click(radio);
  await userEvent.click(screen.getByText('Отправить отзыв'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Отзыв уже отправлен',
  );
});
