'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

import type { Equipment } from '@/lib/types';

export default function EquipmentPage(): React.JSX.Element {
  const [items, setItems] = useState<Equipment[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<void> => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('query', query.trim());
    const response = await fetch(`/api/equipment?${params}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`catalog failed (${response.status})`);
    setItems((await response.json()) as Equipment[]);
  }, [query]);

  useEffect(() => {
    setLoading(true);
    void refresh()
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : 'request failed'),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  async function create(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const response = await fetch('/api/equipment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(form)),
    });
    if (!response.ok) {
      setError(`create failed (${response.status})`);
      return;
    }
    element.reset();
    await refresh();
  }

  async function remove(id: string): Promise<void> {
    const response = await fetch(`/api/equipment/${id}`, { method: 'DELETE' });
    if (!response.ok) {
      setError(`delete failed (${response.status})`);
      return;
    }
    await refresh();
  }

  return (
    <main className="shell library">
      <h1>Equipment catalog</h1>
      <p className="sub">Manage equipment models and physical asset identifiers.</p>

      <section className="card">
        <h2>Add equipment</h2>
        <form className="equipment-form" onSubmit={(event) => void create(event)}>
          <input
            aria-label="Manufacturer"
            name="manufacturer"
            placeholder="Manufacturer"
            required
          />
          <input aria-label="Model" name="model" placeholder="Model" required />
          <input aria-label="Revision" name="revision" placeholder="Revision" />
          <input aria-label="Asset ID" name="asset_id" placeholder="Asset ID" />
          <button type="submit">Add equipment</button>
        </form>
      </section>

      <div className="section-head">
        <h2>Equipment</h2>
        <div className="filters">
          <label>
            Search equipment
            <input value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
      </div>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="skeleton-list" aria-busy="true">
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ) : items.length === 0 ? (
        <p className="empty-row">No equipment yet. Add your first model above.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Equipment</th>
                <th>Revision</th>
                <th>Asset ID</th>
                <th aria-label="actions" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>
                      {item.manufacturer} {item.model}
                    </strong>
                  </td>
                  <td>{item.revision ?? '-'}</td>
                  <td>{item.asset_id ?? 'no asset ID'}</td>
                  <td className="row-actions">
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => void remove(item.id)}
                    >
                      Delete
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
