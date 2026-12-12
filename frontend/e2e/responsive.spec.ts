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
      for (const width of [1920, 1280, 768, 360]) {
        await page.setViewportSize({ width, height: 900 });
        const overflow = await page.evaluate(async () => {
          await document.fonts.ready;
          return document.documentElement.scrollWidth - window.innerWidth;
        });
        expect.soft(overflow, path + ' @ ' + width).toBe(0);
      }
    }
  });
}
