import { http, HttpResponse } from 'msw';
import { server } from '@/test/mocks/server';
import { screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderPage } from '@/test/render';

it.each([0, 1])(
  'loads the full catalog and tied ranks for role %s',
  async (role) => {
    const groups: string[] = [];
    let score = 21;
    server.use(
      http.get('*/api/gamification/me', () =>
        HttpResponse.json({
          points: score,
          rank: 8,
          catalog: Array.from({ length: 7 }, (_, i) => ({
            code: String(i),
            title: 'Награда ' + i,
            description: 'Описание',
            earned: i === 0,
          })),
        }),
      ),
      http.get(
        '*/api/gamification/leaderboards/:group',
        ({ params, request }) => {
          groups.push(
            String(params.group) +
              '?' +
              new URL(request.url).searchParams.toString(),
          );
          return HttpResponse.json(
            [1, 1, 3].map((rank, i) => ({
              userId: crypto.randomUUID(),
              points: rank === 1 ? 101 : 32,
              rank,
              firstName: i ? 'Анна' : null,
            })),
          );
        },
      ),
    );
    const { router } = renderPage('/rewards', role);
    expect(await screen.findByText('21 балл')).toBeVisible();
    expect(
      screen.getByText(role ? '№ 8 среди наставников' : '№ 8 среди менти'),
    ).toBeVisible();
    expect(screen.getByText('Мои достижения · 1 из 7')).toBeVisible();
    expect(screen.getAllByText('○ Не получено')).toHaveLength(6);
    await waitFor(() =>
      expect(screen.getAllByText('32 балла')).toHaveLength(2),
    );
    expect(groups.sort()).toEqual(['mentors?Limit=3', 'students?Limit=3']);
    expect(screen.getAllByText('Участник')).toHaveLength(2);
    expect(screen.getAllByText('1')).toHaveLength(4);
    expect(screen.getAllByText('3')).toHaveLength(2);
    score = 31;
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText('31 балл')).toBeVisible();
    await act(() => router.navigate('/goals'));
    await screen.findByRole('heading', { name: 'Цели и прогресс' });
    score = 35;
    await act(() => router.navigate('/rewards'));
    expect(await screen.findByText('35 баллов')).toBeVisible();
  },
);

it('does not request rewards for a curator', async () => {
  const { client } = renderPage('/rewards', 2);
  expect(await screen.findByText('Доступ запрещён')).toBeVisible();
  expect(client.getQueriesData({ queryKey: ['gamification'] })).toHaveLength(0);
});

it('isolates invalid responses and retries only the broken ranking', async () => {
  let broken = true;
  server.use(
    http.get('*/api/gamification/me', () =>
      HttpResponse.json({ points: 0, rank: null, catalog: [] }),
    ),
    http.get('*/api/gamification/leaderboards/mentors', () =>
      HttpResponse.json(broken ? [{ rank: 0 }] : []),
    ),
  );
  renderPage('/rewards', 0);
  expect(await screen.findByText('Пока вне рейтинга')).toBeVisible();
  expect(screen.getByText('0 баллов')).toBeVisible();
  expect(screen.getByText('Пока нет достижений')).toBeVisible();
  expect(
    await screen.findByText('Александра Константинопольская'),
  ).toBeVisible();
  broken = false;
  await userEvent.click(await screen.findByText('Повторить'));
  expect(await screen.findByText('Пока нет лидеров')).toBeVisible();
});

it('switches mentee goals to the supplied empty mentor state', async () => {
  const alexander = crypto.randomUUID(),
    maria = crypto.randomUUID();
  server.use(
    http.get('*/api/pairs', () =>
      HttpResponse.json(
        [alexander, maria].map((id) => ({
          id,
          partnerId: crypto.randomUUID(),
          status: 0,
          profile: { firstName: id === maria ? 'Мария' : 'Александр' },
        })),
      ),
    ),
    http.get('*/api/goals', ({ request }) =>
      HttpResponse.json({
        totalPages: 1,
        items:
          new URL(request.url).searchParams.get('PairId') === alexander
            ? [
                {
                  id: crypto.randomUUID(),
                  pairId: alexander,
                  skillName: 'CSS',
                  skillId: crypto.randomUUID(),
                  title: 'Сверстать дашборд',
                  tasks: [],
                  status: 'Active',
                },
              ]
            : [],
      }),
    ),
  );
  const { router } = renderPage('/goals', 0);
  const user = userEvent.setup();
  await user.selectOptions(await screen.findByLabelText('Наставник'), maria);
  expect(
    await screen.findByRole('heading', { name: 'Пока нет целей' }),
  ).toBeVisible();
  expect(router.state.location.search).toContain(maria);
  await user.selectOptions(screen.getByLabelText('Наставник'), alexander);
  expect(
    await screen.findByRole('heading', { name: 'Сверстать дашборд' }),
  ).toBeVisible();
});
