import { screen, within } from '@testing-library/react';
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
