'use client';
// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

import { useState } from 'react';
import styles from './AskForm.module.css';

const EXAMPLES = [
  'Which is longer, the Danube or the Rhine?',
  'Who wrote the novel Blade Runner was based on?',
  'What is the deepest point in the ocean called?',
];

export default function AskForm({ onAsk, loading, pending }) {
  const [question, setQuestion] = useState('');
  const ready = question.trim().length >= 5 && !loading;

  function submit(breakIt) {
    if (!ready) return;
    onAsk(question.trim(), breakIt);
  }

  return (
    <section className={styles.shell} aria-label="Ask a question">
      <label className={styles.label} htmlFor="question">
        Your question
      </label>
      <div className={styles.field}>
        <input
          id="question"
          className={styles.input}
          type="text"
          value={question}
          placeholder="Something the open web only answers in pieces"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit(false);
          }}
          disabled={loading}
          autoComplete="off"
        />
        <button className={styles.primary} onClick={() => submit(false)} disabled={!ready}>
          Ask
        </button>
      </div>

      <div className={styles.actions}>
        <button className={styles.secondary} onClick={() => submit(true)} disabled={!ready}>
          Answer it, then plant a false claim
        </button>
        <span className={styles.hint}>Shows the auditor catching a fabrication.</span>
      </div>

      <div className={styles.examples}>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            className={styles.example}
            onClick={() => setQuestion(example)}
            disabled={loading}
            type="button"
          >
            {example}
          </button>
        ))}
      </div>

      {loading && (
        <p className={styles.pending} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          {pending}
        </p>
      )}
    </section>
  );
}
