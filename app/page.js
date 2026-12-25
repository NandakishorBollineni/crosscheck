'use client';

import { useState } from 'react';

const EXAMPLES = [
  'Which is longer, the Danube or the Rhine?',
  'Who wrote the novel Blade Runner was based on, and when was it published?',
  'What is the deepest point in the ocean called and how deep is it?',
  'What did the mayor of Ulaanbaatar say about the 2019 deficit on 14 March?',
];

function highlight(text, quote) {
  if (!quote) return text;
  const words = quote.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 12);
  if (words.length < 3) return text;
  const pattern = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^a-z0-9]+')})`, 'i');
  const parts = text.split(pattern);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    pattern.test(part) && i % 2 === 1 ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>
  );
}

export default function Home() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');

  async function ask(inject) {
    const q = question.trim();
    if (q.length < 5) {
      setError('Ask a real question.');
      return;
    }
    setLoading(true);
    setError('');
    setPending(inject ? 'Answering, then planting a false claim for the auditor' : 'Retrieving, answering, auditing');
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: q, inject }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Something went wrong.');
        setResult(null);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setPending('');
    }
  }

  const byId = new Map((result?.trace?.passages || []).map((p) => [p.id, p]));

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <h1>Crosscheck</h1>
          <span className="tag">two agents, one answer</span>
        </div>
        <p className="sub">
          One agent answers a question using only the passages it retrieved, and cites the exact span behind every
          claim. A second agent sees one claim and one passage, and nothing else. If it cannot support the claim, the
          whole answer is withheld rather than softened with a caveat.
        </p>
      </header>

      <div className="ask">
        <label htmlFor="q">Question</label>
        <div className="row">
          <input
            id="q"
            type="text"
            value={question}
            placeholder="Something the open web only answers in pieces"
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !loading) ask(false);
            }}
            disabled={loading}
          />
          <button className="primary" onClick={() => ask(false)} disabled={loading || question.trim().length < 5}>
            Ask
          </button>
          <button onClick={() => ask(true)} disabled={loading || question.trim().length < 5} title="Answer normally, then plant a fabricated claim to see the auditor catch it">
            Try to break it
          </button>
        </div>
        <div className="examples">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setQuestion(ex)} disabled={loading}>
              {ex}
            </button>
          ))}
        </div>
        <p className="hint">
          Corpus: live Wikipedia. Answers are capped at eight questions per visitor per day so the free model quota
          survives.
        </p>
      </div>

      {loading && (
        <div className="card">
          <p className="reason">
            <span className="spin">●</span> {pending}
          </p>
        </div>
      )}

      {error && <p className="error">{error}</p>}

      {result && !loading && (
        <div className="card">
          <div className={`status ${result.status}`}>
            <span className="dot" />
            <span className="label">
              {result.status === 'verified' ? 'Verified' : result.status === 'qualified' ? 'Partly supported' : 'Refused'}
            </span>
            {result.injected && <span style={{ color: 'var(--dim)' }}>· red team on</span>}
          </div>

          {result.answer && <p className="answer">{result.answer}</p>}
          {result.reason && <p className="reason">{result.reason}</p>}

          {result.status === 'refused' && result.draft && (
            <div className="draft">
              <strong>What agent 1 drafted and agent 2 blocked:</strong> {result.draft}
            </div>
          )}

          {result.claims?.length > 0 && (
            <>
              <h3>Audit, claim by claim</h3>
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '44%' }}>Claim</th>
                    <th style={{ width: '16%' }}>Verdict</th>
                    <th>What the auditor said</th>
                  </tr>
                </thead>
                <tbody>
                  {result.claims.map((c, i) => (
                    <tr key={i}>
                      <td>
                        {c.text}
                        {c.planted && <span className="check">planted by the red team</span>}
                      </td>
                      <td className={`verdict v-${c.verdict}`}>
                        {c.verdict}
                        <span className="check">{c.check === 'code' ? 'checked in code' : c.check === 'model' ? 'checked by agent 2' : 'audit failed'}</span>
                      </td>
                      <td style={{ color: 'var(--muted)', fontSize: '13px' }}>{c.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {result.trace?.passages?.length > 0 && (
            <>
              <h3>Retrieved sources</h3>
              {result.trace.passages.map((p) => {
                const claim = result.claims?.find((c) => c.passage_id === p.id);
                return (
                  <div className="passage" key={p.id}>
                    <div className="head">
                      <span className="pid">{p.id}</span>
                      <a className="ptitle" href={p.url} target="_blank" rel="noreferrer">
                        {p.title}
                      </a>
                    </div>
                    <p>{claim ? highlight(p.text, claim.quote) : p.text}</p>
                  </div>
                );
              })}
            </>
          )}

          <div className="metrics">
            <span><b>{(result.trace?.latencyMs / 1000).toFixed(1)}s</b> end to end</span>
            <span><b>{result.trace?.modelCalls}</b> model calls</span>
            <span><b>{(result.trace?.promptTokens || 0) + (result.trace?.outputTokens || 0)}</b> tokens</span>
            <span><b>{Math.round((result.trace?.coverage || 0) * 100)}%</b> of question matched in corpus</span>
            {typeof result.quota?.remaining === 'number' && <span><b>{result.quota.remaining}</b> questions left today</span>}
          </div>
        </div>
      )}

      <footer>
        <p>
          The audit runs in two layers. Code checks that every cited span literally appears in the passage it points
          at, and that the passage exists. Agent 2 then judges whether the passage actually supports the claim, seeing
          one claim and one passage at a time so it cannot reason its way into agreement.
        </p>
        <p>
          A draft that fails either layer is thrown away whole. A partial support is shown, labelled, and left visible
          rather than smoothed over.
        </p>
      </footer>
    </div>
  );
}
