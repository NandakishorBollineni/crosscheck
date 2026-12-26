'use client';
// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

import AuditList from './AuditList';
import EvidenceList from './EvidenceList';
import styles from './ResultView.module.css';

const LABELS = {
  verified: { title: 'Verified', note: 'Every claim was checked against the passage it cites.' },
  qualified: { title: 'Partly supported', note: 'At least one claim is only partly backed by its source. Read the audit before you trust the answer.' },
  refused: { title: 'Withheld', note: 'This answer did not survive its own audit, so it is not being shown as an answer.' },
};

export default function ResultView({ result }) {
  const label = LABELS[result.status] || LABELS.refused;
  const claims = result.claims || [];
  const passages = result.trace?.passages || [];
  const evidenceCount = passages.filter((p) => claims.some((c) => c.passage_id === p.id)).length;

  return (
    <article className={styles.shell} aria-live="polite">
      <header className={styles.header}>
        <span className={`${styles.status} ${styles[result.status]}`}>
          <span className={styles.dot} aria-hidden="true" />
          {label.title}
        </span>
        {result.injected && <span className={styles.flag}>red team</span>}
      </header>

      {result.status === 'refused' ? (
        <div className={styles.refusal}>
          <p className={styles.refusalText}>{result.answer}</p>
          <p className={styles.refusalReason}>{result.reason}</p>
          {result.draft && (
            <div className={styles.blocked}>
              <span className={styles.blockedLabel}>What was drafted and blocked</span>
              <p className={styles.blockedText}>{result.draft}</p>
            </div>
          )}
        </div>
      ) : (
        <p className={styles.answer}>{result.answer}</p>
      )}

      {result.status !== 'refused' && <p className={styles.note}>{result.reason || label.note}</p>}

      {claims.length > 0 && <AuditList claims={claims} />}
      {passages.length > 0 && (
        <EvidenceList passages={passages} claims={claims} count={evidenceCount} />
      )}

      <footer className={styles.metrics}>
        <Metric value={`${((result.trace?.latencyMs || 0) / 1000).toFixed(1)}s`} label="end to end" />
        <Metric value={result.trace?.modelCalls ?? 0} label="model calls" />
        <Metric
          value={(result.trace?.promptTokens || 0) + (result.trace?.outputTokens || 0)}
          label="tokens"
        />
        <Metric value={`${Math.round((result.trace?.coverage || 0) * 100)}%`} label="question matched in corpus" />
        {typeof result.quota?.remaining === 'number' && (
          <Metric value={result.quota.remaining} label="questions left today" />
        )}
      </footer>
    </article>
  );
}

function Metric({ value, label }) {
  return (
    <span className={styles.metric}>
      <span className={styles.metricValue}>{value}</span>
      <span className={styles.metricLabel}>{label}</span>
    </span>
  );
}
