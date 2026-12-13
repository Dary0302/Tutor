import { test, expect } from '@playwright/test';

test.use({ timezoneId: 'Asia/Yekaterinburg' });
test('mentor plans, moves and cancels in browser time', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('mentor@example.test');
  await page.getByLabel('Пароль').fill('test-password');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Меню профиля' }),
  ).toBeVisible();
  await page.goto('/calendar?month=2038-10');
  await expect(page.getByText(/Asia\/Yekaterinburg/)).toBeVisible();
  await page
    .getByLabel('Подопечный', { exact: true })
    .selectOption({ label: 'Иван Петров' });
  await page.getByRole('button', { name: '15', exact: true }).click();
  await expect(page.getByLabel('Дата', { exact: true })).toHaveValue(
    '2038-10-15',
  );
  await page.getByLabel('Время начала').fill('00:15');
  await page.getByLabel('Время конца').fill('01:30');
  await page.getByLabel('Тема сессии').fill('Практика');
  await page.getByText('Запланировать').click();
  await expect(page.getByRole('table')).toContainText('00:15–01:30');
  await page.getByRole('link', { name: 'Подробнее' }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.getByText('Практика')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByText('Перенести сессию').click();
  await page.getByLabel('Дата *').fill('2038-11-02');
  await page.getByText('Сохранить новое время').click();
  await expect(page.getByText(/2 ноября 2038 · 00:15/)).toBeVisible();
  await page.getByText('Отменить сессию').click();
  await page.getByRole('button', { name: 'Отменить сессию' }).click();
  await expect(page.getByText('Отменена')).toBeVisible();
  await expect(page.getByText('Комментарий наставника')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Написать' })).toBeVisible();
  await page.getByText(/К календарю/).click();
  await expect(page).toHaveURL(/month=2038-11/);
  await expect(page.getByRole('table')).toContainText('Отменена');
});
