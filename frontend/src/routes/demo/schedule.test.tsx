import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { renderPage } from '@/test/render';
import { seedMeeting, pairId } from '@/test/mocks/schedule';
import { server } from '@/test/mocks/server';

function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
it('plans, moves across months and cancels a real session by ID', async () => {
  const user = userEvent.setup();
  const view = renderPage('/calendar?month=2036-03', 1);
  await user.selectOptions(await screen.findByLabelText('Подопечный'), pairId);
  change('Дата', '2036-03-19');
  change('Время начала', '15:00');
  change('Время конца', '14:00');
  await user.type(screen.getByLabelText('Тема сессии'), 'Алгоритмы');
  await user.click(screen.getByText('Запланировать'));
  await screen.findByText('Окончание должно быть позже начала');
  change('Время конца', '16:00');
  server.use(
    http.post('*/api/sessions', () => new HttpResponse(null, { status: 409 }), {
      once: true,
    }),
  );
  await user.click(screen.getByText('Запланировать'));
  await screen.findByText(/Время занято/);
  expect(screen.getByLabelText('Тема сессии')).toHaveValue('Алгоритмы');
  await user.click(screen.getByText('Запланировать'));
  await screen.findByText('Сессия запланирована.');
  const row = within(screen.getByRole('table'));
  expect(row.getByText('15:00–16:00')).toBeVisible();
  await user.click(row.getByText('Подробнее'));
  await user.click(await screen.findByText('Перенести сессию'));
  change('Дата *', '2036-04-04');
  change('Начало *', '14:30');
  expect(screen.queryByText('Причина переноса')).toBeNull();
  await user.click(screen.getByText('Сохранить новое время'));
  await screen.findByText(/4 апреля 2036 · 14:30–16:00/);
  await user.click(await screen.findByText('Отменить сессию'));
  await user.type(
    await screen.findByLabelText('Комментарий (необязательно)'),
    'Изменились планы',
  );
  await user.click(screen.getByText('Отменить сессию'));
  await screen.findByText('Отменена');
  expect(await screen.findByText('Изменились планы')).toBeVisible();
  const address = view.router.state.location.search;
  view.unmount();
  const student = renderPage('/session' + address + '&action=move', 0);
  await screen.findByText('Изменились планы');
  expect(screen.getByText('Написать')).toBeVisible();
  expect(screen.queryByText('Сохранить новое время')).toBeNull();
  expect(screen.queryByText('Формат')).toBeNull();
  await user.click(screen.getByText(/К календарю/));
  expect(
    within(await screen.findByRole('table')).getByText('Алгоритмы'),
  ).toBeVisible();
  expect(student.router.state.location.search).toContain('2036-04');
}, 12000);

it.each(['', 'Результат принят'])(
  'confirms after end and displays only a supplied note "%s"',
  async (comment) => {
    const m = seedMeeting({
      startsAt: new Date(Date.now() - 7200000).toISOString(),
      endsAt: new Date(Date.now() - 3600000).toISOString(),
    });
    const user = userEvent.setup();
    const path = '/session?id=' + m.id;
    const view = renderPage(path, 1);
    await user.click(await screen.findByText('Подтвердить проведение'));
    await user.click(await screen.findByText('Встреча состоялась'));
    if (comment) change('Комментарий (необязательно)', comment);
    await user.click(screen.getByText('Подтвердить проведение'));
    await screen.findByText('Проведена');
    await screen.findByRole('heading', { name: 'Детали сессии' });
    expect(!!screen.queryByText('Комментарий наставника')).toBe(!!comment);
    view.unmount();
    renderPage(path, 0);
    await screen.findByText('Проведена');
    expect(!!screen.queryByText('Комментарий наставника')).toBe(!!comment);
    if (comment) expect(screen.getByText(comment)).toBeVisible();
  },
);
it('renders two meetings on the same day and opens the correct one', async () => {
  const startsAt = new Date(2034, 6, 6, 11).toISOString(),
    endsAt = new Date(2034, 6, 6, 12).toISOString();
  seedMeeting({ startsAt, endsAt, agenda: 'Первая' });
  const second = seedMeeting({ startsAt, endsAt, agenda: 'Вторая' });
  const { router } = renderPage('/calendar?month=2034-07', 0);
  const table = await screen.findByRole('table');
  const user = userEvent.setup();
  await user.click(within(table).getAllByText('Подробнее')[1]!);
  await screen.findByRole('heading', { name: 'Тема сессии' });
  expect(screen.getByText('Вторая')).toBeVisible();
  expect(router.state.location.search).toContain(second.id);
});
it('keeps applications accessible if stats fail, then retries', async () => {
  server.use(
    http.get(
      '*/api/mentors/me/statistics',
      () => new HttpResponse(null, { status: 500 }),
      { once: true },
    ),
  );
  renderPage('/mentor', 1);
  await screen.findByText('Заявок пока нет.');
  await userEvent.click(await screen.findByText('Повторить'));
  await screen.findByText('Предстоящая сессия');
  expect(screen.getByText('Практикум')).toBeVisible();
});
it('rejects unknown IDs, including a direct link', async () => {
  renderPage('/session?id=' + crypto.randomUUID(), 0);
  expect(await screen.findByText(/Нет доступа/)).toBeVisible();
});
it('does not offer planning without pairs', async () => {
  server.use(
    http.get('*/api/sessions/participants', () => HttpResponse.json([])),
  );
  renderPage('/calendar', 1);
  await screen.findByText(/Для планирования нужна активная пара/);
  expect(screen.queryByText('Запланировать')).toBeNull();
});

it('prevents a student from opening an action for a future meeting', async () => {
  const meeting = seedMeeting();
  renderPage('/session?id=' + meeting.id + '&action=cancel', 0);
  await screen.findByText('Практикум');
  expect(screen.queryByText('Отменить сессию')).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByText('Подтвердить проведение')).toBeNull();
});
it('does not allow early confirmation or changing an ongoing meeting', async () => {
  const m = seedMeeting({
    startsAt: new Date(Date.now() - 60000).toISOString(),
  });
  renderPage('/session?id=' + m.id + '&action=confirm', 1);
  expect(await screen.findByRole('alert')).toHaveTextContent('недоступно');
  expect(screen.queryByRole('checkbox')).toBeNull();
});
it('offers a retry instead of an empty month for forbidden calendars', async () => {
  server.use(
    http.get('*/api/sessions', () => new HttpResponse(null, { status: 403 }), {
      once: true,
    }),
  );
  renderPage('/calendar?month=2038-10', 0);
  await screen.findByText(/Нет доступа/);
  expect(screen.queryByText('На этот месяц сессий нет.')).toBeNull();
  await userEvent.click(screen.getByText('Повторить'));
  await screen.findByText('На этот месяц сессий нет.');
});

it.each([0, 1])(
  'shows session actions, topic and the linked participant for role %s',
  async (role) => {
    const user = userEvent.setup();
    const meeting = seedMeeting();
    server.use(
      http.get('*/api/pairs', () =>
        HttpResponse.json([
          {
            id: meeting.pairId,
            profile: {
              firstName: 'Алексей',
              lastName: 'Сергеев',
              city: 'Москва',
            },
          },
        ]),
      ),
    );
    renderPage('/session?id=' + meeting.id, role);
    expect(await screen.findByText('Тема сессии')).toBeVisible();
    expect(
      screen.queryByText(/Чат пока недоступен|Описание|^Формат$/),
    ).toBeNull();
    const actions = screen.getByText('Написать').parentElement!;
    expect(Array.from(actions.children, (x) => x.textContent)).toEqual(
      role
        ? ['Написать', 'Перенести сессию', 'Отменить сессию']
        : ['Написать', 'Обсудить перенос с наставником'],
    );
    const side = within(screen.getByText('Подготовка').closest('aside')!);
    expect(side.getByText('Цели и прогресс')).toHaveAttribute(
      'href',
      '/goals?pair=' + meeting.pairId,
    );
    expect(screen.getByText('Написать')).toHaveAttribute(
      'href',
      '/chat?id=' + meeting.pairId,
    );
    if (role) {
      expect(side.getByText('Открыть профиль')).toHaveAttribute(
        'href',
        '/student?id=' + meeting.pairId,
      );
      return;
    }
    await user.click(side.getByText('Открыть профиль'));
    expect(
      await within(screen.getByRole('dialog')).findByText('Москва'),
    ).toBeVisible();
  },
);
