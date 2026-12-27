import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import Landing from '@/app/page';

it('presents the downtime goal and distinguishes future capabilities from today’s assistant', () => {
  render(<Landing />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Reduce equipment downtime with AI-powered maintenance intelligence.',
  );
  const example = within(screen.getByRole('complementary'));
  expect(example.getByText(/Rev 9/)).toBeVisible();
  expect(example.getByText(/can’t confirm/)).toBeVisible();
  const roadmap = within(screen.getByRole('region', { name: /last time/ }));
  expect(roadmap.getAllByText('Planned')).toHaveLength(4);
  for (const link of screen.getAllByRole('link', { name: 'Open the app' }))
    expect(link).toHaveAttribute('href', '/access');
  expect(screen.getByText('Registration options')).toHaveAttribute('href', '/register');
});
