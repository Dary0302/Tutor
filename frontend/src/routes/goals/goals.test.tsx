import { act, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/mocks/server';
import { seedApplication, hasPair } from '@/test/mocks/applications';
import { renderPage } from '@/test/render';

it('connects approval, task editing, completion, review and progress', async () => {
  const user = userEvent.setup();
  const click = async (name: string) =>
    user.click(await screen.findByText(name));
  seedApplication();
  let view = renderPage('/mentor', 1);
  await click('Принять');
  await screen.findByText('Заявок пока нет.');
  view.unmount();
  expect(hasPair()).toBe(false);
  view = renderPage('/approval-queue', 2);
  await click('Утвердить');
  await waitFor(() => expect(hasPair()).toBe(true));
  view.unmount();
  view = renderPage('/goals', 1);
  await click('Выбрать навык');
  await click('TypeScript');
  await user.type(screen.getByLabelText('Название цели *'), 'Изучить типы');
  await user.type(screen.getByLabelText('Задача 1'), 'Упражнение');
  await click('Создать цель');
  await screen.findByText('Изучить типы');
  await user.type(screen.getByLabelText('Новая задача'), 'Пример');
  await click('Добавить задачу');
  await user.click(await screen.findByLabelText('Удалить задачу Пример'));
  await user.click(within(screen.getByRole('dialog')).getByText('Удалить'));
  await waitFor(() => expect(screen.queryByLabelText('Пример')).toBeNull());
  await click('Редактировать');
  await user.type(await screen.findByDisplayValue('Упражнение'), ' 1');
  await click('Сохранить изменения');
  expect(await screen.findByLabelText('Упражнение 1')).toBeDisabled();
  view.unmount();
  for (const review of [true, false]) {
    view = renderPage('/goals', 0);
    await user.click(await screen.findByLabelText('Упражнение 1'));
    await screen.findByText('На проверке');
    expect(await screen.findByText('100%')).toBeVisible();
    view.unmount();
    view = renderPage('/goals', 1);
    if (review) {
      await click('Вернуть на доработку');
      await user.type(
        await screen.findByLabelText('Комментарий наставника *'),
        'Повторите пример',
      );
      await click('Вернуть на доработку');
      await screen.findByText('Выберите задачи и укажите комментарий.');
      await user.click(screen.getByLabelText('Упражнение 1'));
      await click('Вернуть на доработку');
      await screen.findByText(/Комментарий наставника · Повторите пример/);
      expect(screen.getByLabelText('Упражнение 1')).not.toBeChecked();
    } else {
      await click('Подтвердить выполнение');
      await screen.findByText('Завершена');
      expect(screen.queryByText('Удалить цель')).toBeNull();
    }
    view.unmount();
  }
}, 15000);

it('recovers after a forbidden response and cancels with confirmation', async () => {
  seedApplication({ mentorApproved: true, tutorApproved: true });
  server.use(
    http.get('*/api/goals', () => new HttpResponse(null, { status: 403 }), {
      once: true,
    }),
  );
  const user = userEvent.setup();
  renderPage('/goals', 1);
  await user.click(await screen.findByText('Повторить'));
  await user.click(await screen.findByText('Выбрать навык'));
  await user.click(await screen.findByText('TypeScript'));
  await user.type(screen.getByLabelText('Название цели *'), 'Типы');
  await user.type(screen.getByLabelText('Задача 1'), 'Практика');
  await user.click(screen.getByText('Создать цель'));
  server.use(
    http.post(
      '*/api/goals/:id/tasks',
      () => new HttpResponse(null, { status: 409 }),
      { once: true },
    ),
  );
  await user.type(await screen.findByLabelText('Новая задача'), 'Повтор');
  await user.click(screen.getByText('Добавить задачу'));
  expect(await screen.findByText(/Состояние изменилось/)).toBeVisible();
  expect(screen.queryByLabelText('Повтор')).toBeNull();
  await user.click(await screen.findByText('Удалить цель'));
  await user.click(within(screen.getByRole('dialog')).getByText('Удалить'));
  expect(await screen.findByText('Пока нет целей')).toBeVisible();
});

it('reloads active pairs even on immediate re-entry', async () => {
  const { router } = renderPage('/goals', 0);
  await screen.findByText('Пока нет наставников');
  await act(() => router.navigate('/rewards'));
  await screen.findByRole('heading', { name: 'Награды' });
  seedApplication({ mentorApproved: true, tutorApproved: true });
  await act(() => router.navigate('/goals'));
  expect(await screen.findByText('Пока нет целей')).toBeVisible();
});
