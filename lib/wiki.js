// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

// Retrieval over Wikipedia. Free, no key, and genuinely multi-source: a question
// like "which river is longer" needs two articles, so the corpus forces the
// answerer to work from pieces rather than one page.
//
// Two requests per question, not four: the search, then one call that asks for
// the plain-text extract of every matched page at once. Wikipedia throttles
// bursts from cloud IPs, so the transport retries a 429 with a backoff instead
// of turning a rate limit into a failed answer.

import { contentWords } from './passages.js';
import { rewriteQuery } from './query.js';

const API = 'https://en.wikipedia.org/w/api.php';
const UA = 'crosscheck-research-agent/1.0 (DYLA challenge submission)';

async function wikiJSON(params, attempt = 0) {
  const url = `${API}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`;
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/json' },
    cache: 'no-store',
  });
  if ((res.status === 429 || res.status === 503) && attempt < 3) {
    await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    return wikiJSON(params, attempt + 1);
  }
  if (!res.ok) throw new Error(`wikipedia ${res.status}`);
  return res.json();
}

export async function searchTitles(query, limit = 3) {
  const data = await wikiJSON({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: String(limit),
  });
  return (data.query?.search || []).map((hit) => hit.title);
}

export async function fetchExtracts(titles) {
  if (!titles.length) return [];
  const data = await wikiJSON({
    action: 'query',
    prop: 'extracts',
    explaintext: '1',
    exintro: '1',
    exlimit: 'max',
    redirects: '1',
    titles: titles.join('|'),
  });
  const pages = Object.values(data.query?.pages || {}).filter((p) => p.extract);
  const byTitle = new Map(pages.map((p) => [p.title.toLowerCase(), p]));
  const ordered = [];
  for (const title of titles) {
    const page = byTitle.get(title.toLowerCase());
    if (page) ordered.push(page);
  }
  // Redirects rename pages, so anything left over still belongs in the set.
  for (const page of pages) {
    if (!ordered.includes(page)) ordered.push(page);
  }
  return ordered.map((page) => ({
    title: page.title,
    text: page.extract,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
  }));
}

export async function retrieve(question, { titles = 5 } = {}) {
  const started = Date.now();
  // The full sentence drags in pages that match one phrase and miss the subject,
  // so the search runs on a rewritten query and falls back to the question's own
  // content words if that call fails.
  const rewritten = await rewriteQuery(question);
  const fallback = contentWords(question).slice(0, 10).join(' ');
  const searchFor = rewritten.query || fallback || question;
  const found = await searchTitles(searchFor, titles);
  const pages = await fetchExtracts(found);
  return {
    pages,
    retrievalMs: Date.now() - started,
    searchQuery: searchFor,
    rewrite: { promptTokens: rewritten.usage.promptTokens, outputTokens: rewritten.usage.outputTokens, latencyMs: rewritten.latencyMs },
  };
}
