'use client';
// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

import styles from './AuditList.module.css';

const VERDICT_LABEL = {
  SUPPORTED: 'Supported',
  PARTIAL: 'Partial',
  UNSUPPORTED: 'Not supported',
};

const CHECK_LABEL = {
  code: 'checked in code',
  model: 'checked by the auditor',
  error: 'audit could not run',
};

export default function AuditList({ claims }) {
  return (
    <section className={styles.section} aria-label="The audit">
      <div className={styles.heading}>
        <h2 className={styles.title}>The audit</h2>
        <p className={styles.subtitle}>Every claim, checked against the one passage it cites.</p>
      </div>

      <ol className={styles.list}>
        {claims.map((claim, index) => (
          <li key={index} className={styles.item}>
            <div className={styles.claimRow}>
              <p className={styles.claim}>{claim.text}</p>
              <span className={`${styles.badge} ${styles[claim.verdict.toLowerCase()]}`}>
                {VERDICT_LABEL[claim.verdict] || claim.verdict}
              </span>
            </div>
            <p className={styles.reason}>
              {claim.reason}
              <span className={styles.check}> · {CHECK_LABEL[claim.check] || claim.check}</span>
              {claim.planted && <span className={styles.planted}> · planted by the red team</span>}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
