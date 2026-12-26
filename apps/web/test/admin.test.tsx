import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AdminPage from '@/app/(workspace)/admin/page';

function response(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('administration page', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/admin/organization') {
        return response({ id: 't1', name: 'Factory A', policies: {} });
      }
      if (url === '/api/admin/users') {
        return response([
          { id: 'u1', email: 'tech@example.com', role: 'technician', account_status: 'active' },
        ]);
      }
      if (url === '/api/admin/workspaces') return response([{ id: 'w1', name: 'Plant 1' }]);
      return new Response(null, { status: 404 });
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows the tenant-scoped users and workspaces', async () => {
    render(<AdminPage />);
    expect(await screen.findByText(/Factory A/)).toBeInTheDocument();
    expect(screen.getByText(/tech@example.com/)).toBeInTheDocument();
    expect(screen.getByText('Plant 1')).toBeInTheDocument();
  });

  it.each(['manager', 'suspended', 'active'])('confirms and persists %s', async (action) => {
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
    const user = {
      id: 'u1',
      email: 'tech@example.com',
      role: 'technician',
      account_status: action === 'active' ? 'suspended' : 'active',
    };
    fetchMock.mockImplementation(async (input, init) => {
      if (init?.method === 'PUT') {
        Object.assign(user, JSON.parse(String(init.body)));
        return response(user);
      }
      return response(
        String(input).endsWith('/users')
          ? [user]
          : String(input).endsWith('/workspaces')
            ? []
            : { name: 'Factory' },
      );
    });
    render(<AdminPage />);
    const role = await screen.findByLabelText('Role for tech@example.com');
    if (action === 'manager') fireEvent.change(role, { target: { value: action } });
    else fireEvent.click(screen.getByText(action === 'active' ? 'Reactivate' : 'Suspend'));
    expect(confirm).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/users/u1',
      expect.objectContaining({ method: 'PUT' }),
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(7));
    if (action === 'manager') expect(role).toHaveValue(action);
    else expect(screen.getByText(action)).toBeVisible();
  });
});
