import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderPage } from '@/test/render';

it.each(['/mentor', '/mentor?session=none'])(
  'shows mentor dashboard variant %s with unavailable mutations',
  async (path) => {
    renderPage(path, 1);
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
  renderPage('/calendar', role);
  expect(
    await screen.findByRole('heading', { name: 'Календарь сессий' }),
  ).toBeVisible();
  expect(screen.getByRole('table')).toHaveTextContent(
    role ? 'Екатерина Смирнова' : 'Александр Иванов',
  );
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
  renderPage('/calendar', 1);
  await user.click(await screen.findByRole('button', { name: '12' }));
  expect(screen.getByLabelText('Дата')).toHaveValue('2026-11-12');
  await user.click(screen.getByLabelText('Следующий месяц'));
  expect(screen.getByText('На этот месяц сессий нет.')).toBeVisible();
  await user.click(screen.getByLabelText('Предыдущий месяц'));
  await user.click(screen.getAllByRole('link', { name: 'Подробнее' })[0]!);
  expect(
    await screen.findByRole('heading', { name: 'Детали сессии' }),
  ).toBeVisible();
});
