import { expect, test } from '@playwright/test';

test('goals lifecycle across mentor and mentee with aligned desktop layout', async ({
  page,
}) => {
  test.setTimeout(90_000);
  async function login(email: string) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('test-password');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Меню профиля' }),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Основная навигация' })
      .getByRole('link', { name: 'Цели и прогресс' })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Цели и прогресс', exact: true }),
    ).toBeVisible();
  }
  async function geometry() {
    const layout = await page.evaluate(() => {
      const main = document.querySelector('main')!.getBoundingClientRect();
      const header = document
        .querySelector('.site-header__inner')!
        .getBoundingClientRect();
      const footer = document
        .querySelector('.site-footer__inner')!
        .getBoundingClientRect();
      const cards = [...document.querySelectorAll('.goals-card')].map((node) =>
        node.getBoundingClientRect(),
      );
      const nav = document
        .querySelector('.site-header nav')!
        .getBoundingClientRect();
      const account = document
        .querySelector('.site-header__account')!
        .getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        main: { left: main.left, right: main.right },
        header: { left: header.left, right: header.right },
        footer: { left: footer.left, right: footer.right },
        cardsFit: cards.every(
          (r) => r.left >= main.left - 1 && r.right <= main.right + 1,
        ),
        navFits: nav.right <= account.left + 1,
      };
    });
    expect(layout.overflow).toBe(false);
    expect(layout.cardsFit).toBe(true);
    expect(layout.navFits).toBe(true);
    expect(layout.header.left).toBeCloseTo(layout.main.left, 0);
    expect(layout.header.right).toBeCloseTo(layout.main.right, 0);
    expect(layout.footer.left).toBeCloseTo(layout.main.left, 0);
    expect(layout.footer.right).toBeCloseTo(layout.main.right, 0);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await login('mentor@example.test');
  await page.getByRole('button', { name: 'Создать цель', exact: true }).click();
  await expect(page.getByText('Заполните поле.').first()).toBeVisible();
  const fieldTops = await page
    .locator('.goal-form__grid .field__control')
    .evaluateAll((nodes) =>
      nodes.slice(0, 2).map((n) => n.getBoundingClientRect().top),
    );
  expect(fieldTops[0]).toBe(fieldTops[1]);
  const title =
    'Собрать страницу и проверить длинное название цели без выхода за границы карточки';
  await page.getByLabel('Название цели', { exact: true }).fill(title);
  await page
    .getByLabel('Навык', { exact: true })
    .selectOption({ label: 'HTML' });
  await page
    .getByLabel('Задача 1', { exact: true })
    .fill(
      'Подготовить семантическую структуру страницы с доступными полями и длинным описанием',
    );
  await page
    .getByRole('button', { name: 'Убрать задачу 2 из новой цели' })
    .click();
  await page.getByRole('button', { name: 'Создать цель', exact: true }).click();
  let card = page.getByRole('article', { name: title });
  await expect(card).toBeVisible();
  await expect(card.getByRole('checkbox')).toBeDisabled();
  await card.getByRole('button', { name: 'Добавить задачу' }).click();
  await card.getByLabel(/Новая задача для цели/).fill('Временная задача');
  await card.getByRole('button', { name: 'Сохранить задачу' }).click();
  await card
    .getByRole('button', { name: 'Удалить задачу: Временная задача' })
    .click();
  await expect(card.getByLabel('Временная задача')).toHaveCount(0);
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1080 });
    await geometry();
  }
  await login('menti@example.test');
  card = page.getByRole('article', { name: title });
  await expect(page.getByLabel('Наставник', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Создать цель' })).toHaveCount(
    0,
  );
  await card.getByRole('checkbox').click();
  await expect(card.getByText('На проверке', { exact: true })).toBeVisible();
  await card.getByRole('checkbox').click();
  await expect(card.getByText('В работе', { exact: true })).toBeVisible();
  await card.getByRole('checkbox').click();
  await expect(card.getByText('На проверке', { exact: true })).toBeVisible();
  for (const width of [1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1080 });
    await geometry();
  }
  await page.reload();
  await expect(card.getByText('На проверке', { exact: true })).toBeVisible();
  await login('mentor@example.test');
  card = page.getByRole('article', { name: title });
  await card.getByRole('button', { name: 'Отметить цель выполненной' }).click();
  await expect(card.getByText('Завершена', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: /Удалить/ })).toHaveCount(0);
  await expect(card.getByRole('checkbox')).toBeDisabled();
  await page.goto('/goals?pair=77777777-7777-4777-8777-000000000000');
  await expect(
    page.getByRole('heading', { name: 'Пара наставничества недоступна' }),
  ).toBeVisible();
  const footerBottom = await page
    .locator('.site-footer')
    .evaluate((node) => node.getBoundingClientRect().bottom);
  expect(footerBottom).toBeGreaterThanOrEqual(1080);
  await geometry();
});
