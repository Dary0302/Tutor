import { http, HttpResponse } from 'msw';
import { server } from '@/test/mocks/server';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderPage } from '@/test/render';

it.each([
  [0, '240 баллов'],
  [1, '580 баллов'],
] as const)('shows rewards for role %s', async (role, total) => {
  renderPage('/rewards', role);
  expect(await screen.findByRole('heading', { name: 'Награды' })).toBeVisible();
  expect(
    within(screen.getByRole('main')).getAllByText(total).length,
  ).toBeGreaterThan(0);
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
