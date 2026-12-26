'use client';

import { useState } from 'react';

import { readAnswer } from '@/lib/readAnswer';
import { AnswerPanel } from '@/components/AnswerPanel';
import { SearchResults } from '@/components/SearchResults';
import type { AskResponse, RetrieveResponse, SearchMode } from '@/lib/types';

type Turn =
  | { kind: 'user'; text: string }
  | { kind: 'answer'; answer: AskResponse }
  | { kind: 'results'; results: RetrieveResponse };

const EXAMPLES = [
  'What does fault code E42 mean?',
  'How do I reset the HX-200 compressor?',
  'What is the torque spec for the pump housing bolts?',
];

export default function Home(): React.JSX.Element {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<SearchMode>('hybrid');
  const [currentOnly, setCurrentOnly] = useState(true);
  const [equipmentModel, setEquipmentModel] = useState('');
  const [revision, setRevision] = useState('');
  const [showOptions, setShowOptions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partial, setPartial] = useState('');
  const [asking, setAsking] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);

  async function run(which: 'ask' | 'search'): Promise<void> {
    const q = query.trim();
    if (q === '') return;
    setLoading(true);
    setError(null);
    setTurns((t) => [...t, { kind: 'user', text: q }]);
    setQuery('');
    try {
      if (which === 'ask') {
        setAsking(true);
        const resp = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
          body: JSON.stringify({
            query: q,
            equipment_model: equipmentModel || null,
            revision: revision || null,
          }),
        });
        if (!resp.ok) throw new Error(`ask failed (${resp.status})`);
        const answer = await readAnswer(resp, setPartial);
        setTurns((t) => [...t, { kind: 'answer', answer }]);
      } else {
        const resp = await fetch('/api/retrieve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q, mode, current_only: currentOnly }),
        });
        if (!resp.ok) throw new Error(`search failed (${resp.status})`);
        const results = (await resp.json()) as RetrieveResponse;
        setTurns((t) => [...t, { kind: 'results', results }]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'request failed');
    } finally {
      setPartial('');
      setAsking(false);
      setLoading(false);
    }
  }

  const empty = turns.length === 0;

  return (
    <main className="chat">
      <div className="chat-head">
        <h1>Technician Assistant</h1>
        <p className="sub">Grounded, cited answers from your equipment documentation.</p>
      </div>

      <div className="chat-log" aria-live="polite">
        {empty ? (
          <div className="empty-state">
            <p className="empty-title">Ask anything about your equipment</p>
            <p className="empty-sub">
              Every answer is grounded in your manuals and shows its source, or abstains.
            </p>
            <div className="example-chips">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="chip"
                  onClick={() => setQuery(ex)}
                  disabled={loading}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {turns.map((turn, i) =>
          turn.kind === 'user' ? (
            <div key={i} className="msg msg--user">
              <div className="bubble">{turn.text}</div>
            </div>
          ) : turn.kind === 'answer' ? (
            <div key={i} className="msg msg--assistant">
              <AnswerPanel answer={turn.answer} messageId={turn.answer.message_id ?? undefined} />
            </div>
          ) : (
            <div key={i} className="msg msg--assistant">
              <SearchResults results={turn.results} />
            </div>
          ),
        )}

        {loading ? (
          <div className="msg msg--assistant">
            {partial ? (
              <div className="bubble">
                {partial}
                <span aria-hidden>▍</span>
              </div>
            ) : (
              <>
                {asking && <p role="status">Searching manuals and checking evidence…</p>}
                <div className="typing" aria-label="working">
                  <span />
                  <span />
                  <span />
                </div>
              </>
            )}
          </div>
        ) : null}
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void run('ask');
        }}
      >
        {showOptions ? (
          <div className="filters">
            <label>
              Search mode
              <select
                aria-label="search mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as SearchMode)}
              >
                <option value="hybrid">Hybrid</option>
                <option value="lexical">Keyword</option>
                <option value="vector">Semantic</option>
              </select>
            </label>
            <label>
              Equipment model
              <input
                aria-label="equipment model"
                value={equipmentModel}
                onChange={(e) => setEquipmentModel(e.target.value)}
                placeholder="optional"
              />
            </label>
            <label>
              Revision
              <input
                aria-label="revision"
                value={revision}
                onChange={(e) => setRevision(e.target.value)}
                placeholder="optional"
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={currentOnly}
                onChange={(e) => setCurrentOnly(e.target.checked)}
              />
              Current versions only
            </label>
          </div>
        ) : null}

        <div className="composer-row">
          <textarea
            aria-label="question"
            placeholder="Ask a question, or search the docs…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void run('ask');
              }
            }}
            rows={1}
          />
          <div className="composer-actions">
            <button
              type="button"
              className="icon-toggle"
              aria-label="toggle options"
              aria-pressed={showOptions}
              onClick={() => setShowOptions((v) => !v)}
            >
              Options
            </button>
            <button
              type="button"
              className="secondary"
              disabled={loading || query.trim() === ''}
              onClick={() => void run('search')}
            >
              Search passages
            </button>
            <button type="submit" disabled={loading || query.trim() === ''}>
              Ask assistant
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
