'use client';
// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

import styles from './EvidenceList.module.css';

function escape(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlight(text, quote) {
  if (!quote) return text;
  const words = quote
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 12);
  if (words.length < 3) return text;
  const pattern = new RegExp(`(${words.map(escape).join('[^a-z0-9]+')})`, 'i');
  const parts = text.split(pattern);
  if (parts.length === 1) return text;
  return parts.map((part, index) =>
    index % 2 === 1 ? <mark key={index}>{part}</mark> : <span key={index}>{part}</span>
  );
}

export default function EvidenceList({ passages, claims, count }) {
  const cited = passages.filter((p) => claims.some((c) => c.passage_id === p.id));
  const rest = passages.filter((p) => !cited.includes(p));

  return (
    <section className={styles.section} aria-label="The evidence">
      <div className={styles.heading}>
        <h2 className={styles.title}>The evidence</h2>
        <p className={styles.subtitle}>
          {cited.length > 0
            ? `${count} source${count === 1 ? '' : 's'} cited. The highlighted span is what the claim leans on.`
            : 'What the agent retrieved before it decided it could not answer.'}
        </p>
      </div>

      <div className={styles.grid}>
        {cited.map((passage) => {
          const claim = claims.find((c) => c.passage_id === passage.id);
          return (
            <article key={passage.id} className={styles.card}>
              <div className={styles.cardHead}>
                <span className={styles.pid}>{passage.id}</span>
                <a className={styles.source} href={passage.url} target="_blank" rel="noreferrer">
                  {passage.title}
                </a>
              </div>
              <p className={styles.text}>{highlight(passage.text, claim?.quote)}</p>
            </article>
          );
        })}
      </div>

      {rest.length > 0 && (
        <details className={styles.more}>
          <summary className={styles.moreSummary}>
            {rest.length} more passage{rest.length === 1 ? '' : 's'} retrieved, not cited
          </summary>
          <div className={styles.grid}>
            {rest.map((passage) => (
              <article key={passage.id} className={`${styles.card} ${styles.uncited}`}>
                <div className={styles.cardHead}>
                  <span className={styles.pid}>{passage.id}</span>
                  <a className={styles.source} href={passage.url} target="_blank" rel="noreferrer">
                    {passage.title}
                  </a>
                </div>
                <p className={styles.text}>{passage.text}</p>
              </article>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
