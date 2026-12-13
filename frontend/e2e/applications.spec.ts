import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1920, height: 1080 } });

test('application lifecycle and confirmation dialogs across three roles', async ({
  page,
}) => {
  async function login(email: string) {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('test-password');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Меню профиля' }),
    ).toBeVisible();
  }
  async function send() {
    await page.goto('/mentors/22222222-2222-4222-8222-222222222222');
    await expect(page.getByLabel('Сопроводительное сообщение')).toBeDisabled();
    await page.getByRole('button', { name: 'Отправить заявку' }).click();
    await expect(page.getByRole('status')).toContainText('Заявка отправлена.');
  }
  await login('menti@example.test');
  await send();
  await page
    .getByRole('navigation', { name: 'Основная навигация' })
    .getByRole('link', { name: 'Мои заявки' })
    .click();
  await expect(page.getByRole('heading', { name: 'Мои заявки' })).toBeVisible();
  const geometry = await page
    .locator('.site-header__inner')
    .evaluate((header) => {
      const rect = header.getBoundingClientRect();
      const account = header
        .querySelector('.site-header__account')!
        .getBoundingClientRect();
      const nav = header.querySelector('nav')!.getBoundingClientRect();
      return {
        headerHeight: rect.height,
        headerRight: rect.right,
        accountRight: account.right,
        navRight: nav.right,
        accountLeft: account.left,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
  expect(geometry.headerHeight).toBe(98);
  expect(geometry.accountRight).toBeLessThanOrEqual(geometry.headerRight);
  expect(geometry.navRight).toBeLessThanOrEqual(geometry.accountLeft);
  expect(geometry.overflow).toBe(false);
  await page.getByRole('button', { name: 'Отменить заявку' }).click();
  const cancel = page.getByRole('dialog', { name: 'Отменить заявку?' });
  await expect(cancel).toBeVisible();
  expect((await cancel.boundingBox())?.width).toBe(467);
  await cancel.getByRole('button', { name: 'Не отменять' }).click();
  await page.getByRole('button', { name: 'Отменить заявку' }).click();
  await cancel.getByRole('button', { name: 'Да, отменить заявку' }).click();
  await expect(page.getByText('Заявок пока нет.')).toBeVisible();

  await send();
  await login('mentor@example.test');
  await page.goto('/requests');
  const incoming = page.locator('.mentor-requests .application-card').first();
  await expect(
    page.getByRole('heading', { name: 'Новые заявки' }),
  ).toBeVisible();
  await expect(
    incoming.getByText('Новая заявка', { exact: true }),
  ).toBeVisible();
  await expect(
    incoming.getByRole('heading', { name: 'Анна Иванова' }),
  ).toBeVisible();
  await expect(incoming.getByText('Цель наставничества')).toBeVisible();
  await expect(incoming.getByRole('button')).toHaveText([
    'Подробнее',
    'Принять',
    'Отклонить',
  ]);
  await expect(incoming.getByText(/Совместимость/)).toHaveCount(0);
  await incoming.getByRole('button', { name: 'Подробнее' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Анкета менти' }),
  ).toContainText('Изучить frontend');
  await page.keyboard.press('Escape');
  await incoming.getByRole('button', { name: 'Отклонить' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/mentor');
  async function checkDashboard() {
    await expect(page.getByText('Предстоящая сессия')).toBeVisible();
    await expect(
      page.locator('.mentor-dashboard section .card').first(),
    ).toBeVisible();
    const offsets = await page
      .locator('.mentor-dashboard')
      .evaluate((panel) => {
        const top = (q: string) =>
          panel.querySelector(q)!.getBoundingClientRect().top;
        return [
          top(':scope > section > h2') - top(':scope > aside > h2'),
          top(':scope > section .card') - top(':scope > aside .card'),
        ];
      });
    expect(offsets).toEqual([0, 0]);
    const title = page.locator('.mentor-applications-title');
    const centerOffset = await title.evaluate((heading) => {
      const [text, tag] = Array.from(heading.children, (element) => {
        const box = element.getBoundingClientRect();
        return box.top + box.height / 2;
      });
      return Math.abs(text! - tag!);
    });
    expect(centerOffset).toBeLessThan(1);
  }
  await expect(
    page.getByRole('button', { name: 'Принять', exact: true }),
  ).toBeVisible();
  await checkDashboard();
  await expect(page.getByRole('button', { name: 'Уточнить' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Принять', exact: true }).click();
  await expect(page.getByText('Заявок пока нет.')).toBeVisible();
  await checkDashboard();
  await page.goto('/requests');
  const panel = page.locator('.card.empty-panel');
  const questionnaire = panel.getByRole('link', { name: 'Перейти к анкете' });
  await expect(questionnaire).toBeVisible();
  const viewport = page.viewportSize();
  for (const width of [1920, 360]) {
    await page.setViewportSize({ width, height: 900 });
    const offset = await questionnaire.evaluate((link) => {
      const card = link.parentElement!.getBoundingClientRect();
      const button = link.getBoundingClientRect();
      return Math.abs(
        button.left + button.width / 2 - card.left - card.width / 2,
      );
    });
    expect(offset).toBeLessThan(1);
  }
  if (viewport) await page.setViewportSize(viewport);
  await login('curator@example.test');
  await page
    .getByRole('link', { name: 'Очередь на утверждение', exact: true })
    .first()
    .click();
  await page.getByRole('button', { name: /Подробнее.*Анна Иванова/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Анкета менти' }),
  ).toContainText('Изучить frontend');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Отклонить', exact: true }).click();
  const refusal = page.getByRole('dialog', { name: 'Отклонение заявки' });
  await expect(refusal).toBeVisible();
  expect((await refusal.boundingBox())?.width).toBe(472);
  await refusal.getByRole('button', { name: 'Не отклонять' }).click();
  await page.getByRole('button', { name: 'Утвердить' }).click();
  await expect(page.getByText('Заявок пока нет.')).toBeVisible();
  await login('mentor@example.test');
  await page.goto('/goals');
  await page.getByText('Выбрать навык').click();
  await page.getByLabel('Поиск навыка').fill('Type');
  expect(
    await page.getByLabel('Поиск навыка').evaluate((input) => {
      const style = getComputedStyle(input);
      const ring =
        parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const box = input.getBoundingClientRect();
      const panel = input.closest('.skill-picker')!;
      const left = panel.getBoundingClientRect().left;
      return (
        ring > 0 &&
        box.left - ring >= left &&
        box.right + ring <= left + panel.clientWidth
      );
    }),
  ).toBe(true);
  await page.getByRole('button', { name: 'TypeScript' }).click();
  await page.getByLabel('Название цели *').fill('Разработка приложения');
  async function checkRow(label: string, button: string) {
    const field = await page.getByLabel(label, { exact: true }).boundingBox();
    const action = await page
      .getByRole('button', { name: button, exact: true })
      .first()
      .boundingBox();
    expect(
      Math.abs(field!.y + field!.height / 2 - action!.y - action!.height / 2),
    ).toBeLessThan(1);
  }
  await page.getByText('+ Добавить задачу').click();
  await checkRow('Задача 1', 'Убрать');
  await page.getByText('Убрать').last().click();
  await page.getByLabel('Задача 1').fill('Практика'.repeat(20));
  await page.getByText('Создать цель').click();
  await expect(page.getByText('Разработка приложения')).toBeVisible();
  await checkRow('Новая задача', 'Добавить задачу');
  for (const width of [1920, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('progressbar')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test('цвет каждого этапа соответствует решению по заявке', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('menti@example.test');
  await page.getByLabel('Пароль').fill('test-password');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Меню профиля' }),
  ).toBeVisible();
  await page.evaluate(() => {
    const states = [
      [null, null],
      [true, null],
      [false, null],
      [true, false],
      [true, true],
    ];
    sessionStorage.setItem(
      'kurator.mock.applications',
      JSON.stringify(
        states.map(([mentorApproved, tutorApproved]) => ({
          id: crypto.randomUUID(),
          mentorId: crypto.randomUUID(),
          mentorApproved,
          tutorApproved,
          reasonForRefusal:
            mentorApproved === false || tutorApproved === false
              ? 'Отказ'
              : null,
        })),
      ),
    );
  });
  await page.goto('/applications');
  const blue = 'rgb(49, 95, 168)',
    green = 'rgb(35, 106, 82)',
    red = 'rgb(163, 65, 59)',
    white = 'rgb(255, 255, 255)',
    grey = 'rgb(220, 230, 243)';
  const statuses = page.getByRole('region', { name: 'Статус заявки' });
  await expect(statuses).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Меню профиля' })).toHaveCSS(
    'background-color',
    'rgb(232, 240, 253)',
  );
  const firstCard = page.locator('.application-card').first();
  await expect(firstCard).toHaveCSS('border-top-color', grey);
  await expect(firstCard.locator('.match')).toHaveCount(0);
  await expect(firstCard.locator('.application-person h3').first()).toHaveCSS(
    'color',
    'rgb(36, 59, 100)',
  );
  await expect(
    firstCard.getByRole('button', { name: 'Подробнее' }).first(),
  ).toHaveCSS('background-color', white);
  const pairs = [
    [blue, white],
    [green, blue],
    [red, white],
    [green, red],
    [green, green],
  ];
  for (const width of [1920, 360]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [i, pair] of pairs.entries()) {
      const steps = statuses.nth(i).getByRole('listitem');
      for (const [j, color] of pair.entries()) {
        const circle = steps.nth(j).locator('span');
        await expect(circle).toHaveCSS('background-color', color);
        await expect(circle).toHaveCSS('color', color === white ? grey : white);
        if (color === white)
          await expect(circle).toHaveCSS('border-color', grey);
        await expect(steps.nth(j).locator('p')).toHaveCSS(
          'color',
          color === white ? 'rgb(82, 105, 133)' : color,
        );
      }
      if (width === 1920)
        await expect(statuses.nth(i).locator('ol')).toHaveCSS(
          'background-image',
          new RegExp(pair[0] === green ? '35, 106, 82' : '220, 230, 243'),
        );
    }
  }
});
