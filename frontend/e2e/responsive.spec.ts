import { test, expect } from '@playwright/test';

const groups = [
  [
    'guest',
    '/',
    '/login',
    '/register',
    '/faq',
    '/faq?id=0',
    '/faq?id=1',
    '/faq?id=2',
    '/agreement',
    '/recovery',
    '/reset',
  ],
  [
    'menti',
    '/questionnaire',
    '/search',
    '/compare?mentor=22222222-2222-4222-8222-222222222222',
    '/mentors/22222222-2222-4222-8222-222222222222',
    '/applications',
    '/partners?empty',
    '/goals?mentor=maria',
    '/partners',
    '/review',
    '/chat',
    '/support',
    '/finish',
    '/goals',
    '/calendar',
    '/rewards',
    '/session',
  ],
  [
    'mentor',
    '/mentor',
    '/mentor?session=none',
    '/partners?empty',
    '/chat',
    '/support',
    '/finish',
    '/rewards',
    '/session?action=cancel',
    '/session?action=confirm',
    '/partners',
    '/student',
    '/requests',
    '/calendar',
    '/session?action=move',
    '/goal',
    '/goal?action=return',
    '/goals',
    '/questionnaire',
  ],
  [
    'curator',
    '/tickets',
    '/tickets?id=0',
    '/tickets?empty',
    '/content?edit&id=0',
    '/content',
    '/content?edit',
    '/approval-queue',
  ],
] as const;
for (const [role, ...paths] of groups) {
  test('адаптивные страницы ' + role, async ({ page }) => {
    test.setTimeout(180000);
    if (role !== 'guest') {
      await page.goto('/login');
      await page.getByLabel('Email').fill(role + '@example.test');
      await page.getByLabel('Пароль').fill('test-password');
      await page.getByRole('button', { name: 'Войти', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Меню профиля' }),
      ).toBeVisible();
    }
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('main h1').first(), path).toBeVisible();
      await expect(page.locator('main')).not.toContainText(
        /Доступ запрещён|Страница не найдена|Не удалось открыть страницу/,
      );
      await expect(page).toHaveURL(new URL(path, 'http://127.0.0.1:4173').href);
      if (role === 'menti' || role === 'mentor') {
        const profile = page
          .locator('header.site-header')
          .getByRole('link', { name: 'Моя анкета' });
        await expect(profile, path).toHaveCSS(
          'background-color',
          'rgb(56, 104, 188)',
        );
        await expect(profile, path).toHaveCSS('color', 'rgb(255, 255, 255)');
      }
      if (path === '/rewards') {
        await expect(page.getByText('✓ Получено')).toBeVisible();
        await expect(page.locator('.role-page__rank')).toHaveCount(2);
      }
      for (const width of [1920, 1280, 768, 360]) {
        await page.setViewportSize({ width, height: 900 });
        const overlap = await page
          .locator('label > textarea.field__control:enabled')
          .evaluateAll((fields) =>
            fields.some((field) => {
              const label = field.parentElement!;
              const text = document.createRange();
              text.setStart(label, 0);
              text.setEndBefore(field);
              (field as HTMLTextAreaElement).focus({ preventScroll: true });
              const style = getComputedStyle(field);
              const edge =
                field.getBoundingClientRect().top -
                parseFloat(style.outlineWidth) -
                parseFloat(style.outlineOffset);
              return text.getBoundingClientRect().bottom > edge;
            }),
          );
        expect.soft(overlap, path + ' @ ' + width).toBe(false);
        const overflow = await page.evaluate(async () => {
          await document.fonts.ready;
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect.soft(overflow, path + ' @ ' + width).toBe(0);
        if (path === '/partners?empty') {
          await expect(page.locator('.pair-grid .empty-panel')).toBeVisible();
          const main = page.getByRole('main');
          if (role === 'mentor') {
            await expect(
              main.getByRole('link', { name: 'Заявки', exact: true }),
            ).toHaveCount(0);
          }
          const button = main.getByRole('link', {
            name: role === 'mentor' ? 'К заявкам' : 'Подобрать наставника',
            exact: true,
          });
          await expect(button).toHaveCount(1);
          const offset = await button.evaluate((link) => {
            const panel = link.closest('.empty-panel')!.getBoundingClientRect();
            const box = link.getBoundingClientRect();
            return Math.abs(
              panel.left + panel.width / 2 - box.left - box.width / 2,
            );
          });
          expect(offset).toBeLessThan(1);
        }
      }
    }
  });
}
