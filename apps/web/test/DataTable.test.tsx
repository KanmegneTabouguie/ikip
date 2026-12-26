import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { DataTable } from '@/components/DataTable';
it('sorts across pages, resets pagination, and exposes direction', () => {
  render(
    <DataTable rows={Array.from({ length: 26 }, (_, i) => i + 1)} columns={[['Number', (n) => n]]}>
      {(n) => (
        <tr key={n}>
          <td>{n}</td>
        </tr>
      )}
    </DataTable>,
  );
  expect(screen.getAllByRole('cell')).toHaveLength(25);
  fireEvent.click(screen.getByText('Next'));
  expect(screen.getByText('26 total · Page 2 of 2')).toBeVisible();
  const button = screen.getByRole('button', { name: 'Number' });
  fireEvent.click(button);
  expect(screen.getAllByRole('cell')[0]).toHaveTextContent('1');
  fireEvent.click(button);
  expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'descending');
  expect(screen.getAllByRole('cell')[0]).toHaveTextContent('26');
});
