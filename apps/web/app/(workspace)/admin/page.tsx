'use client';
import { DataTable } from '@/components/DataTable';

import { FormEvent, useCallback, useEffect, useState } from 'react';

import type { AdminUser, Organization, Workspace } from '@/lib/types';

export default function AdminPage(): React.JSX.Element {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<void> => {
    const [orgResponse, usersResponse, workspacesResponse] = await Promise.all([
      fetch('/api/admin/organization'),
      fetch('/api/admin/users'),
      fetch('/api/admin/workspaces'),
    ]);
    if (!orgResponse.ok || !usersResponse.ok || !workspacesResponse.ok) {
      throw new Error('administration data could not be loaded');
    }
    setOrganization((await orgResponse.json()) as Organization);
    setUsers((await usersResponse.json()) as AdminUser[]);
    setWorkspaces((await workspacesResponse.json()) as Workspace[]);
  }, []);

  useEffect(() => {
    setLoading(true);
    void refresh()
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : 'request failed'),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  const [saving, setSaving] = useState(false);
  async function update(
    user: AdminUser,
    role: AdminUser['role'],
    status: AdminUser['account_status'],
  ) {
    const action =
      role !== user.role
        ? 'Change role to ' + role
        : status === 'active'
          ? 'Reactivate'
          : 'Suspend';
    if (!window.confirm(action + ' for ' + user.email + '?')) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/users/' + user.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, role, account_status: status }),
      });
      if (!response.ok)
        return setError(
          response.status === 409
            ? 'Keep at least one active administrator.'
            : 'User update failed (' + response.status + ')',
        );
      await refresh();
    } catch {
      setError('Could not refresh user details. Please reload.');
    } finally {
      setSaving(false);
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const element = event.currentTarget;
    const data = Object.fromEntries(new FormData(element));
    const response = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, account_status: 'active' }),
    });
    if (!response.ok) return setError(`user creation failed (${response.status})`);
    element.reset();
    await refresh();
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const element = event.currentTarget;
    const data = Object.fromEntries(new FormData(element));
    const response = await fetch('/api/admin/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) return setError(`workspace creation failed (${response.status})`);
    element.reset();
    await refresh();
  }

  return (
    <main className="shell library">
      <h1>Administration</h1>
      <p className="sub">{organization?.name ?? 'Organization'} · users, roles and workspaces</p>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card">
        <h2>Add a user</h2>
        <form className="equipment-form" onSubmit={(event) => void createUser(event)}>
          <input
            aria-label="User email"
            name="email"
            type="email"
            placeholder="name@org.com"
            required
          />
          <select aria-label="User role" name="role" defaultValue="technician">
            <option value="technician">Technician</option>
            <option value="manager">Manager</option>
            <option value="admin">Admin</option>
          </select>
          <button type="submit">Add user</button>
        </form>
      </section>

      <h2>Users</h2>
      {loading ? (
        <div className="skeleton-list" aria-busy="true">
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ) : users.length === 0 ? (
        <p className="empty-row">No users yet.</p>
      ) : (
        <DataTable
          rows={users}
          columns={[
            ['Email', (r) => r.email],
            ['Role', (r) => r.role],
            ['Status', (r) => r.account_status],
            ['Actions'],
          ]}
        >
          {(user) => (
            <tr key={user.id}>
              <td>{user.email}</td>
              <td>
                <select
                  aria-label={'Role for ' + user.email}
                  disabled={saving}
                  value={user.role}
                  onChange={(event) =>
                    void update(
                      user,
                      event.target.value as AdminUser['role'],
                      user.account_status ?? 'active',
                    )
                  }
                >
                  {['technician', 'manager', 'admin'].map((role) => (
                    <option key={role}>{role}</option>
                  ))}
                </select>
              </td>
              <td>
                <span className={user.account_status === 'suspended' ? 'state suspended' : 'state'}>
                  {user.account_status ?? 'active'}
                </span>
              </td>
              <td>
                <button
                  type="button"
                  className="secondary"
                  disabled={saving}
                  onClick={() =>
                    void update(
                      user,
                      user.role,
                      user.account_status === 'suspended' ? 'active' : 'suspended',
                    )
                  }
                >
                  {user.account_status === 'suspended' ? 'Reactivate' : 'Suspend'}
                </button>
              </td>
            </tr>
          )}
        </DataTable>
      )}

      <section className="card">
        <h2>Add a workspace</h2>
        <form className="equipment-form" onSubmit={(event) => void createWorkspace(event)}>
          <input aria-label="Workspace name" name="name" placeholder="Workspace name" required />
          <button type="submit">Add workspace</button>
        </form>
      </section>

      <h2>Workspaces</h2>
      {loading ? null : workspaces.length === 0 ? (
        <p className="empty-row">No workspaces yet.</p>
      ) : (
        <ul className="chip-list">
          {workspaces.map((workspace) => (
            <li key={workspace.id} className="chip">
              {workspace.name}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
