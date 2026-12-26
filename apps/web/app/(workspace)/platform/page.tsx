'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

import type { PlatformOrganization } from '@/lib/types';

export default function PlatformPage(): React.JSX.Element {
  const [organizations, setOrganizations] = useState<PlatformOrganization[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<void> => {
    const response = await fetch('/api/platform/organizations');
    if (!response.ok) throw new Error(`organizations could not be loaded (${response.status})`);
    setOrganizations((await response.json()) as PlatformOrganization[]);
  }, []);

  useEffect(() => {
    setLoading(true);
    void refresh()
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : 'request failed'),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  async function createOrganization(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const response = await fetch('/api/platform/organizations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, configuration: {}, policies: {} }),
    });
    if (!response.ok) return setError(`organization creation failed (${response.status})`);
    form.reset();
    await refresh();
  }

  async function deleteOrganization(organization: PlatformOrganization): Promise<void> {
    const expectedName = window.prompt(
      `Permanent deletion cannot be undone. Type "${organization.name}" to confirm.`,
    );
    if (expectedName !== organization.name) return;
    const query = new URLSearchParams({ expected_name: expectedName });
    const response = await fetch(
      `/api/platform/organizations/${organization.id}?${query.toString()}`,
      { method: 'DELETE' },
    );
    if (!response.ok) return setError(`organization deletion failed (${response.status})`);
    await refresh();
  }

  return (
    <main className="shell library">
      <h1>Platform operations</h1>
      <p className="sub">
        Cross-tenant organization lifecycle. Access requires a separately configured platform
        operator identity.
      </p>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}

      <section className="card">
        <h2>Create organization</h2>
        <form className="equipment-form" onSubmit={(event) => void createOrganization(event)}>
          <input
            aria-label="Organization name"
            name="name"
            placeholder="Organization name"
            required
          />
          <input
            aria-label="Initial admin email"
            name="admin_email"
            type="email"
            placeholder="admin@org.com"
            required
          />
          <button type="submit">Create organization</button>
        </form>
      </section>

      <h2>Organizations</h2>
      {loading ? (
        <div className="skeleton-list" aria-busy="true">
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ) : organizations.length === 0 ? (
        <p className="empty-row">No organizations yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Organization</th>
                <th aria-label="actions" />
              </tr>
            </thead>
            <tbody>
              {organizations.map((organization) => (
                <tr key={organization.id}>
                  <td>
                    <strong>{organization.name}</strong>
                  </td>
                  <td className="row-actions">
                    <button
                      className="danger"
                      type="button"
                      onClick={() => void deleteOrganization(organization)}
                    >
                      Permanently delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
