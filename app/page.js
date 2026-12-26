'use client';
// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

import { useState } from 'react';
import AskForm from '../components/AskForm';
import ResultView from '../components/ResultView';
import styles from './page.module.css';

const PENDING = {
  ask: 'Retrieving sources, then answering, then auditing',
  break: 'Answering, then planting a false claim for the auditor',
};

export default function Home() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState('');

  async function ask(question, breakIt) {
    setLoading(true);
    setError('');
    setResult(null);
    setPending(breakIt ? PENDING.break : PENDING.ask);

    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, inject: breakIt ? true : false }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Something went wrong. Try again.');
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

  return (
    <div className={styles.page}>
      <header className={styles.masthead}>
        <a className={styles.wordmark} href="/">
          Crosscheck
        </a>
        <nav className={styles.nav}>
          <a href="#how">How it works</a>
          <a href="https://github.com/NandakishorBollineni/crosscheck" target="_blank" rel="noreferrer">
            Source
          </a>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <h1 className={styles.headline}>Two agents. One answer.</h1>
          <p className={styles.lede}>
            One agent answers using only the sources it retrieved, and cites the exact span behind every claim. A
            second agent sees one claim and one passage, and nothing else. If it cannot support the claim, the answer
            is withheld instead of softened.
          </p>
        </section>

        <AskForm onAsk={ask} loading={loading} pending={pending} />

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {result && <ResultView result={result} />}

        <section className={styles.how} id="how">
          <h2 className={styles.howTitle}>How it works</h2>
          <div className={styles.steps}>
            <div className={styles.step}>
              <span className={styles.stepNumber}>01</span>
              <h3>Retrieve, or refuse early</h3>
              <p>
                Wikipedia search returns a handful of articles. If the question&rsquo;s own words are not in them,
                the request stops there, before a model is called and before anything can be invented.
              </p>
            </div>
            <div className={styles.step}>
              <span className={styles.stepNumber}>02</span>
              <h3>Answer with spans</h3>
              <p>
                The first agent may only use those passages. Every claim it makes carries the id of the passage it
                came from and the span it copied, word for word.
              </p>
            </div>
            <div className={styles.step}>
              <span className={styles.stepNumber}>03</span>
              <h3>Catch it, in two layers</h3>
              <p>
                Code checks that each quoted span exists in the passage it points at. Then a second agent judges
                whether that passage actually supports the claim. One failure withholds the whole answer.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <p>
          Built by Nanda Kishor Bollineni. Sources: live Wikipedia. Answers are capped at eight questions per visitor
          per day so the free model quota survives.
        </p>
      </footer>
    </div>
  );
}
