import { http, HttpResponse } from 'msw';
import { server } from '@/test/mocks/server';
import { seedMeeting } from '@/test/mocks/schedule';
import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderPage } from '@/test/render';

it.each(['/mentor', '/mentor?session=none'])(
  'shows mentor dashboard variant %s with unavailable mutations',
  async (path) => {
    if (path.includes('none'))
      server.use(
        http.get('*/api/mentors/me/statistics', () =>
          HttpResponse.json({
            activeStudents: 0,
            newApplications: 0,
            completedSessions: 0,
            nextSession: null,
          }),
        ),
      );
    renderPage(path, 1);
    await screen.findByText('Проведено сессий');
    expect(
      await screen.findByRole('heading', { name: 'Главная наставника' }),
    ).toBeVisible();
    expect(await screen.findByText('Заявок пока нет.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Уточнить' }),
    ).not.toBeInTheDocument();
    expect(
      !!screen.queryByRole('heading', { name: 'Предстоящая сессия' }),
    ).toBe(!path.includes('none'));
  },
);
it.each([0, 1])('shows role %s calendar with fixture events', async (role) => {
  seedMeeting({ startsAt: new Date(2035, 10, 5, 12).toISOString() });
  renderPage('/calendar?month=2035-11', role);
  expect(
    await screen.findByRole('heading', { name: 'Календарь сессий' }),
  ).toBeVisible();
  expect(await screen.findByRole('table')).toHaveTextContent('Иван Петров');
  expect(!!screen.queryByRole('button', { name: 'Запланировать' })).toBe(
    role === 1,
  );
});
it.each([0, 1])('shows role %s goals without an active pair', async (role) => {
  renderPage('/goals', role);
  expect(
    await screen.findByRole('heading', { name: 'Цели и прогресс' }),
  ).toBeVisible();
  expect(
    await screen.findByText(
      role ? 'Пока нет подопечных' : 'Пока нет наставников',
    ),
  ).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
  const nav = screen.getByRole('navigation');
  expect(
    within(nav).queryByRole('link', { name: 'Награды' }),
  ).toBeInTheDocument();
});
it('redirects unauthenticated preview access', async () => {
  renderPage('/compare');
  expect(await screen.findByRole('heading', { name: 'Вход' })).toBeVisible();
});

it('selects a calendar day, navigates between months and opens a meeting', async () => {
  const user = userEvent.setup();
  seedMeeting({ startsAt: new Date(2035, 10, 3, 12).toISOString() });
  renderPage('/calendar?month=2035-11', 1);
  await screen.findByLabelText('Дата');
  await user.click(await screen.findByRole('button', { name: '12' }));
  expect(screen.getByLabelText('Дата')).toHaveValue('2035-11-12');
  await user.click(screen.getByLabelText('Следующий месяц'));
  expect(await screen.findByText('На этот месяц сессий нет.')).toBeVisible();
  await user.click(screen.getByLabelText('Предыдущий месяц'));
  await user.click(await screen.findByRole('link', { name: 'Подробнее' }));
  expect(
    await screen.findByRole('heading', { name: 'Детали сессии' }),
  ).toBeVisible();
});
