import { setupPairs } from '@/test/mocks/mentorship';
import { seedMeeting } from '@/test/mocks/schedule';
import { seedApplication } from '@/test/mocks/applications';
import { it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderPage } from '@/test/render';

it('opens help, an article and the agreement', async () => {
  const user = userEvent.setup();
  renderPage('/faq');
  await user.click((await screen.findAllByText('Читать статью'))[0]!);
  expect(
    await screen.findByText('Определите, зачем вам наставник'),
  ).toBeVisible();
  await user.click(
    screen.getByRole('link', { name: 'Пользовательское соглашение' }),
  );
  expect(
    await screen.findByRole('heading', { name: 'Пользовательское соглашение' }),
  ).toBeVisible();
});
it('previews recovery and checks matching passwords locally', async () => {
  const user = userEvent.setup();
  renderPage('/recovery');
  await user.type(await screen.findByLabelText('Email *'), 'test@example.test');
  await user.click(screen.getByText('Отправить ссылку'));
  await user.click(await screen.findByText('Посмотреть форму нового пароля'));
  await user.type(await screen.findByLabelText('Новый пароль'), 'abc');
  await user.type(screen.getByLabelText('Повторите пароль'), 'ab');
  await user.click(screen.getByText('Сохранить пароль'));
  expect(screen.getByRole('alert')).toHaveTextContent('Пароли не совпадают');
  await user.type(screen.getByLabelText('Повторите пароль'), 'c');
  await user.click(screen.getByText('Сохранить пароль'));
  expect(screen.getByText(/Пароль не изменён/)).toBeVisible();
});
it('opens participant chat without mixing dialogues', async () => {
  const user = userEvent.setup();
  setupPairs();
  renderPage('/partners', 0);
  await user.click((await screen.findAllByText('Написать'))[0]!);
  await user.type(await screen.findByLabelText('Сообщение'), 'Обсудим проект?');
  await user.click(screen.getByText('Отправить'));
  expect(
    await within(screen.getByRole('article')).findByText('Обсудим проект?'),
  ).toBeVisible();
  await user.click(screen.getByText('Мария Петрова'));
  expect(
    within(screen.getByRole('article')).queryByText('Обсудим проект?'),
  ).toBeNull();
});
it('restricts curator routes', async () => {
  renderPage('/tickets', 0);
  expect(await screen.findByText('Доступ запрещён')).toBeVisible();
});
it('opens a ticket and previews a reply', async () => {
  const user = userEvent.setup();
  renderPage('/tickets', 2);
  await user.click((await screen.findAllByText('Подробнее'))[0]!);
  await user.click(await screen.findByText('Отправить ответ'));
  expect(screen.getByRole('status')).toHaveTextContent('Ответ не отправлен');
});
it('requires confirmation before removing an example article', async () => {
  const user = userEvent.setup();
  renderPage('/content', 2);
  await user.click((await screen.findAllByText('Удалить'))[0]!);
  await user.click(
    within(screen.getByRole('dialog')).getByText('Удалить статью'),
  );
  expect(screen.getAllByText('Читать статью')).toHaveLength(2);
  await user.click(screen.getByText('Создать статью'));
  await user.type(
    await screen.findByLabelText('Текст статьи *'),
    'Пример текста',
  );
  await user.click(screen.getByText('Предпросмотр'));
  expect(screen.getByText('Пример текста')).toBeVisible();
});
it('adds tasks to the goal editor', async () => {
  const user = userEvent.setup();
  seedApplication({ mentorApproved: true, tutorApproved: true });
  renderPage('/goals', 1);
  await user.click(await screen.findByText('+ Добавить задачу'));
  expect(screen.getByLabelText('Задача 2')).toBeVisible();
});
it('opens session details and rescheduling for the mentor', async () => {
  const user = userEvent.setup();
  renderPage('/session?id=' + seedMeeting().id, 1);
  await user.click(await screen.findByText('Перенести сессию'));
  expect(await screen.findByLabelText('Дата *')).toBeVisible();
});
it.each([
  ['/tickets?empty', 2, 'Нет обращений'],
  ['/support', 0, 'Новое обращение'],
  ['/finish', 1, 'Завершить наставничество?'],
  ['/review', 0, 'Оцените работу наставника'],
  ['/student', 1, 'Профиль подопечного'],
  ['/partners?empty', 1, 'Пока нет подопечных'],
  ['/goal?action=return', 1, 'Вернуть цель на доработку?'],
  ['/session?action=cancel', 1, 'Отменить сессию?'],
  ['/session?action=confirm', 1, 'Подтвердите проведение встречи'],
] as const)('shows %s for the appropriate role', async (path, role, title) => {
  renderPage(path, role);
  expect(await screen.findByRole('heading', { name: title })).toBeVisible();
});
