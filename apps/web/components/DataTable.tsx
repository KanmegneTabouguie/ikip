'use client';
import { useState, type ReactNode } from 'react';

type Column<T> = [label: string, value?: (row: T) => string | number | null | undefined];
const compare = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const size = 25;

export function DataTable<T>({
  rows,
  columns,
  children,
}: {
  rows: T[];
  columns: Column<T>[];
  children: (row: T) => ReactNode;
}) {
  const [sort, setSort] = useState({ label: '', ascending: true });
  const [index, setIndex] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(index, pages - 1);
  const value = columns.find(([label]) => label === sort.label)?.[1];
  const ordered = value
    ? [...rows].sort(
        (a, b) =>
          compare.compare(String(value(a) ?? ''), String(value(b) ?? '')) *
          (sort.ascending ? 1 : -1),
      )
    : rows;
  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map(([label, read]) => {
                const active = sort.label === label;
                return (
                  <th
                    key={label}
                    scope="col"
                    aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : undefined}
                  >
                    {read ? (
                      <button
                        type="button"
                        className="sort-column"
                        onClick={() => {
                          setSort({ label, ascending: !active || !sort.ascending });
                          setIndex(0);
                        }}
                      >
                        {label}{' '}
                        <span aria-hidden>{active ? (sort.ascending ? '↑' : '↓') : '↕'}</span>
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>{ordered.slice(page * size, (page + 1) * size).map(children)}</tbody>
        </table>
      </div>
      <div className="table-pages">
        <span role="status">
          {rows.length} total · Page {page + 1} of {pages}
        </span>
        {pages > 1 && (
          <>
            <button
              className="secondary"
              type="button"
              disabled={!page}
              onClick={() => setIndex(page - 1)}
            >
              Previous
            </button>
            <button
              className="secondary"
              type="button"
              disabled={page + 1 >= pages}
              onClick={() => setIndex(page + 1)}
            >
              Next
            </button>
          </>
        )}
      </div>
    </>
  );
}
