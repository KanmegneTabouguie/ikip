import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import Landing from '@/app/page';

it('connects the downtime goal to four maintenance outcomes', () => {
  render(<Landing />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Reduce equipment downtime with AI-powered maintenance intelligence.',
  );
  const example = within(screen.getByRole('complementary'));
  expect(example.getByText(/Rev 9/)).toBeVisible();
  expect(example.getByText(/can’t confirm/)).toBeVisible();
  const promise = screen.getByRole('region', { name: /next shift/ });
  expect(screen.getByRole('link', { name: 'Our promise' })).toHaveAttribute('href', '#promise');
  expect(promise).toHaveAttribute('id', 'promise');
  expect(within(promise).getAllByRole('article')).toHaveLength(4);
  expect(screen.queryByText(/roadmap|planned/i)).not.toBeInTheDocument();
  for (const link of screen.getAllByRole('link', { name: 'Open the app' }))
    expect(link).toHaveAttribute('href', '/access');
  expect(screen.getByText('Registration options')).toHaveAttribute('href', '/register');
});
