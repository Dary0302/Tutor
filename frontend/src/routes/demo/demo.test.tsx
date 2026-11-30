import { screen } from '@testing-library/react';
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
it('redirects unauthenticated preview access', async () => {
  renderPage('/compare');
  expect(await screen.findByRole('heading', { name: 'Вход' })).toBeVisible();
});
