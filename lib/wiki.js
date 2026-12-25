// Retrieval over Wikipedia. Free, no key, and genuinely multi-source: a question
// like "which river is longer" needs two articles, so the corpus forces the
// answerer to work from pieces rather than one page.

const API = 'https://en.wikipedia.org/w/api.php';
const UA = 'crosscheck-research-agent/1.0 (DYLA challenge submission)';

async function wikiJSON(params) {
  const url = `${API}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`;
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/json' },
    cache: 'no-store',
  });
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

export async function fetchExtract(title) {
  const data = await wikiJSON({
    action: 'query',
    prop: 'extracts',
    explaintext: '1',
    redirects: '1',
    titles: title,
  });
  const pages = data.query?.pages || {};
  const page = Object.values(pages)[0];
  if (!page || !page.extract) return null;
  return {
    title: page.title,
    text: page.extract,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
  };
}

export async function retrieve(question, { titles = 3 } = {}) {
  const started = Date.now();
  const found = await searchTitles(question, titles);
  const pages = (await Promise.all(found.map((t) => fetchExtract(t).catch(() => null)))).filter(Boolean);
  return { pages, retrievalMs: Date.now() - started };
}
