// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

// Retrieval is only as good as the search string. A question like "who stayed
// in orbit while the first two astronauts walked on the Moon" matches pages
// about the wrong mission when it is sent to search verbatim, so one cheap call
// turns the question into the query a person would actually type.
//
// This is retrieval-side only. The answerer never sees this call, and it cannot
// put facts into the answer: it only chooses what to look up.

import { geminiJSON } from './gemini.js';

const SYSTEM = `You turn a question into a short Wikipedia search query.
Rules:
- Output only a query of two to six words.
- Name the entities the question is about, not the question's grammar.
- Never answer the question.
- If the question names nothing specific, use its most distinctive nouns.`;

export async function rewriteQuery(question) {
  try {
    const out = await geminiJSON({
      system: SYSTEM,
      prompt: `Question: ${question}`,
      schema: {
        type: 'OBJECT',
        properties: { query: { type: 'STRING' } },
        required: ['query'],
      },
      maxOutputTokens: 60,
      timeoutMs: 8000,
    });
    const query = String(out.data.query || '').trim();
    return { query: query || null, usage: out.usage, latencyMs: out.latencyMs };
  } catch {
    return { query: null, usage: { promptTokens: 0, outputTokens: 0 }, latencyMs: 0 };
  }
}
