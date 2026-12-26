// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

// Passage building and ranking. Everything the answerer sees is a passage with
// a stable id, so a citation is a pointer into a fixed set rather than a URL the
// model made up.

const STOPWORDS = new Set(
  `a an the of in on at for to and or but is are was were be been being what which who whom whose
   when where why how did does do done has have had with from by as that this these those it its
   there their they he she his her them than then into about over under more most much many
   can could should would will shall may might i you we our your`.split(/\s+/)
);

export function contentWords(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30);
}

function chunkSentences(sentences, minChars = 160, maxChars = 460) {
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (!current) current = sentence;
    else if ((current + ' ' + sentence).length <= maxChars) current += ' ' + sentence;
    else {
      chunks.push(current);
      current = sentence;
    }
    if (current.length >= minChars && current.length >= maxChars * 0.75) {
      chunks.push(current);
      current = '';
    }
  }
  if (current && current.length > 60) chunks.push(current);
  return chunks;
}

/**
 * Build passages from retrieved pages and rank them against the question.
 * Coverage is the share of the question's content words that appear anywhere in
 * the retrieved text. Low coverage means the corpus does not hold the answer,
 * and that decision is made before any model call.
 */
export function buildPassages(question, pages, { limit = 6 } = {}) {
  const terms = [...new Set(contentWords(question))];
  const candidates = [];

  for (const page of pages) {
    const chunks = chunkSentences(splitSentences(page.text));
    for (const text of chunks) {
      const lower = text.toLowerCase();
      const matched = terms.filter((t) => lower.includes(t));
      candidates.push({ page, text, matched: matched.length, score: 0 });
    }
  }

  const docFreq = new Map();
  for (const term of terms) {
    let count = 0;
    for (const c of candidates) if (c.text.toLowerCase().includes(term)) count += 1;
    docFreq.set(term, count);
  }

  const total = candidates.length || 1;
  for (const c of candidates) {
    let score = 0;
    for (const term of terms) {
      if (!c.text.toLowerCase().includes(term)) continue;
      const df = docFreq.get(term) || 0;
      score += Math.log(1 + total / (1 + df));
    }
    c.score = Number(score.toFixed(3));
  }

  const allText = pages.map((p) => p.text.toLowerCase()).join(' ');
  const covered = terms.filter((t) => allText.includes(t));
  const coverage = terms.length ? covered.length / terms.length : 0;

  // The lead section of each page almost always carries the facts a question is
  // after (height, date, name), even when a later chunk scores higher on term
  // overlap. Keep the leads in front, then fill with the best-scoring chunks.
  const leads = [];
  const perPage = new Map();
  for (const c of candidates) {
    const count = perPage.get(c.page.title) || 0;
    if (count >= 2) continue;
    perPage.set(c.page.title, count + 1);
    leads.push(c);
  }

  const chosen = [];
  const seenText = new Set();
  for (const c of [...leads, ...candidates.filter((x) => x.score > 0).sort((a, b) => b.score - a.score)]) {
    if (chosen.length >= limit) break;
    if (seenText.has(c.text)) continue;
    seenText.add(c.text);
    chosen.push(c);
  }

  const ranked = chosen.map((c, i) => ({
    id: `P${i + 1}`,
    title: c.page.title,
    url: c.page.url,
    text: c.text,
    score: c.score,
  }));

  return { passages: ranked, coverage: Number(coverage.toFixed(2)), terms, missingTerms: terms.filter((t) => !covered.includes(t)) };
}
