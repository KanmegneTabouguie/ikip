'use client';

import { Fragment, FormEvent, useCallback, useEffect, useState } from 'react';

import type { DocumentSummary, DocumentVersion, Equipment, IngestionJob } from '@/lib/types';

export default function DocumentsPage(): React.JSX.Element {
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [jobs, setJobs] = useState<IngestionJob[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [versions, setVersions] = useState<Record<string, DocumentVersion[]>>({});
  const [query, setQuery] = useState('');
  const [documentType, setDocumentType] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (): Promise<void> => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('query', query.trim());
    if (documentType.trim()) params.set('type', documentType.trim());
    if (equipmentId) params.set('equipment_id', equipmentId);
    const [documentResponse, jobResponse, equipmentResponse] = await Promise.all([
      fetch(`/api/documents?${params}`, { cache: 'no-store' }),
      fetch('/api/ingestion-jobs', { cache: 'no-store' }),
      fetch('/api/equipment', { cache: 'no-store' }),
    ]);
    if (!documentResponse.ok || !jobResponse.ok || !equipmentResponse.ok) {
      throw new Error('library could not be loaded');
    }
    setDocuments((await documentResponse.json()) as DocumentSummary[]);
    setJobs((await jobResponse.json()) as IngestionJob[]);
    setEquipment((await equipmentResponse.json()) as Equipment[]);
  }, [documentType, equipmentId, query]);

  useEffect(() => {
    setLoading(true);
    void refresh()
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : 'request failed'),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  async function upload(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/documents', {
        method: 'POST',
        body: new FormData(event.currentTarget),
      });
      if (!response.ok) throw new Error(`upload failed (${response.status})`);
      event.currentTarget.reset();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'upload failed');
    } finally {
      setBusy(false);
    }
  }

  async function toggleVersions(documentId: string): Promise<void> {
    if (versions[documentId]) {
      setVersions((current) => {
        const next = { ...current };
        delete next[documentId];
        return next;
      });
      return;
    }
    const response = await fetch(`/api/documents/${documentId}/versions`);
    if (!response.ok) {
      setError(`version history failed (${response.status})`);
      return;
    }
    const history = (await response.json()) as DocumentVersion[];
    setVersions((current) => ({ ...current, [documentId]: history }));
  }

  async function categorize(documentId: string, nextType: string): Promise<void> {
    const response = await fetch(`/api/documents/${documentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: nextType || null }),
    });
    if (!response.ok) {
      setError(`categorization failed (${response.status})`);
      return;
    }
    await refresh();
  }

  async function associate(documentId: string, selectedEquipmentId: string): Promise<void> {
    if (!selectedEquipmentId) return;
    const response = await fetch(`/api/equipment/${selectedEquipmentId}/documents/${documentId}`, {
      method: 'PUT',
    });
    if (!response.ok) setError(`association failed (${response.status})`);
  }

  return (
    <main className="shell library">
      <h1>Document library</h1>
      <p className="sub">Upload manuals, track ingestion, and inspect retained revisions.</p>

      <section className="card">
        <h2>Upload a manual</h2>
        <form className="upload-form" onSubmit={(event) => void upload(event)}>
          <label>
            Document file
            <input name="file" type="file" required />
          </label>
          <label>
            Equipment
            <select value={equipmentId} onChange={(event) => setEquipmentId(event.target.value)}>
              <option value="">All equipment</option>
              {equipment.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.manufacturer} {item.model} {item.revision ?? ''}
                </option>
              ))}
            </select>
          </label>
          <button disabled={busy} type="submit">
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </form>
      </section>

      <div className="section-head">
        <h2>Documents</h2>
        <div className="filters">
          <label>
            Title
            <input value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label>
            Type
            <input value={documentType} onChange={(event) => setDocumentType(event.target.value)} />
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
          <span className="skeleton" />
        </div>
      ) : documents.length === 0 ? (
        <p className="empty-row">No matching documents.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Revision</th>
                <th>History</th>
                <th>Category</th>
                <th>Equipment</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((document) => (
                <Fragment key={document.id}>
                  <tr>
                    <td>
                      <strong>{document.title}</strong>
                    </td>
                    <td>{document.type ?? 'uncategorized'}</td>
                    <td>{document.current_revision ?? '-'}</td>
                    <td>
                      <button
                        className="secondary"
                        type="button"
                        onClick={() => void toggleVersions(document.id)}
                      >
                        Versions ({document.version_count})
                      </button>
                    </td>
                    <td>
                      <select
                        aria-label={`Category for ${document.title}`}
                        value={document.type ?? ''}
                        onChange={(event) => void categorize(document.id, event.target.value)}
                      >
                        <option value="">Uncategorized</option>
                        <option value="manual">Manual</option>
                        <option value="maintenance-manual">Maintenance manual</option>
                        <option value="datasheet">Datasheet</option>
                        <option value="procedure">Procedure</option>
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={`Equipment for ${document.title}`}
                        defaultValue=""
                        onChange={(event) => void associate(document.id, event.target.value)}
                      >
                        <option value="">Choose…</option>
                        {equipment.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.manufacturer} {item.model}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                  {versions[document.id] ? (
                    <tr className="subrow">
                      <td colSpan={6}>
                        <ul className="version-list">
                          {(versions[document.id] ?? []).map((version) => (
                            <li key={version.id}>
                              {version.revision}
                              {version.is_current ? ' (current)' : ''}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Recent ingestion jobs</h2>
      {jobs.length === 0 ? (
        <p className="empty-row">No ingestion jobs yet.</p>
      ) : (
        <ul className="job-list">
          {jobs.map((job) => (
            <li key={job.id}>
              <code>{job.source}</code> <span className={`job job--${job.state}`}>{job.state}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
