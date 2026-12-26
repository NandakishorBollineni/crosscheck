// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

// Two agents and the policy that sits between them.
//
// Agent 1 (answerer) sees the passages and nothing else.
// Agent 2 (auditor) sees one claim and the one passage it cites. It never sees
// agent 1's reasoning or the other claims, so it cannot be talked into agreeing.
// The code in this file also checks the citation itself, because a model asked
// to grade its own quote will happily approve a paraphrase of something it made up.

import { geminiJSON } from './gemini.js';

const ANSWER_SYSTEM = `You answer a question using ONLY the numbered passages you are given.
You have no other knowledge. If the passages do not contain enough to answer, you say so.

Rules:
1. Use only the passages. Never add facts from memory, and never guess a number, date or name.
2. Every factual statement in your answer must appear as a claim object.
3. Each claim carries the id of the passage that supports it and a "quote" copied word for word from that passage, 8 to 40 words, with no ellipsis and no edits.
4. Keep the answer to three sentences or fewer.
5. If the passages answer only part of the question, answer that part and leave the rest out. Say in the answer what the passages do not cover. Only return sufficient=false with an empty answer when the passages say nothing useful at all.`;

const ANSWER_SCHEMA = {
  type: 'OBJECT',
  properties: {
    sufficient: { type: 'BOOLEAN' },
    answer: { type: 'STRING' },
    claims: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          passage_id: { type: 'STRING' },
          quote: { type: 'STRING' },
        },
        required: ['text', 'passage_id', 'quote'],
      },
    },
  },
  required: ['sufficient', 'answer', 'claims'],
};

const AUDIT_SYSTEM = `You are an auditor. You are given ONE claim and ONE passage.
Decide whether the passage supports the claim as written.

- SUPPORTED: the passage states the claim, or the claim is a direct restatement of it.
- PARTIAL: the passage supports part of the claim, or supports it only with a material difference (a different date, place, scope or subject).
- UNSUPPORTED: the passage does not support the claim, contradicts it, or the claim adds something the passage never says.

Judge only the passage in front of you. Do not use outside knowledge, and do not assume the claim is true because it sounds plausible.
Be strict about numbers, dates, names and units. A rounded or altered figure is PARTIAL at best.`;

const AUDIT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: { type: 'STRING', enum: ['SUPPORTED', 'PARTIAL', 'UNSUPPORTED'] },
    reason: { type: 'STRING' },
  },
  required: ['verdict', 'reason'],
};

export function formatPassages(passages) {
  return passages
    .map((p) => `[${p.id}] ${p.title}\n${p.text.slice(0, 1200)}`)
    .join('\n\n');
}

export async function answerQuestion(question, passages) {
  return geminiJSON({
    system: ANSWER_SYSTEM,
    prompt: `Question: ${question}\n\nPassages:\n\n${formatPassages(passages)}`,
    schema: ANSWER_SCHEMA,
    maxOutputTokens: 900,
  });
}

export async function auditClaim(claim, passage) {
  return geminiJSON({
    system: AUDIT_SYSTEM,
    prompt: `CLAIM: ${claim.text}\n\nQUOTED SPAN FROM THE CITED PASSAGE: "${claim.quote}"\n\nPASSAGE [${passage.id}] ${passage.title}:\n${passage.text.slice(0, 1400)}`,
    schema: AUDIT_SCHEMA,
    maxOutputTokens: 300,
  });
}

// Word-sequence containment: tolerant of punctuation and whitespace, intolerant
// of invented text. If the quote is not in the passage, no model opinion can
// rescue it.
export function quoteFoundInPassage(quote, passageText) {
  const words = (s) =>
    String(s)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  const q = words(quote);
  const p = words(passageText);
  if (q.length === 0) return false;
  if (q.length > p.length) return false;
  const first = q[0];
  for (let i = 0; i < p.length; i += 1) {
    if (p[i] !== first) continue;
    let ok = true;
    for (let j = 1; j < q.length; j += 1) {
      if (p[i + j] !== q[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Run both agents over one draft.
 * `inject` is the red-team switch used by the UI and the tests: it plants a bad
 * claim in agent 1's draft so the auditor has something to catch.
 */
export async function runVerification(draft, passages, { inject = null } = {}) {
  const byId = new Map(passages.map((p) => [p.id, p]));
  let claims = Array.isArray(draft.claims) ? draft.claims.slice(0, 6) : [];

  if (inject && claims.length > 0) {
    claims = [...claims, inject(claims, passages)];
  }

  const results = [];
  let modelCalls = 0;
  let promptTokens = 0;
  let outputTokens = 0;

  const checked = await Promise.all(
    claims.map(async (claim) => {
      const passage = byId.get(claim.passage_id);
      if (!passage) {
        return {
          ...claim,
          verdict: 'UNSUPPORTED',
          check: 'code',
          reason: `cites ${claim.passage_id || 'nothing'}, which is not in the retrieved set`,
        };
      }
      if (!quoteFoundInPassage(claim.quote, passage.text)) {
        return {
          ...claim,
          verdict: 'UNSUPPORTED',
          check: 'code',
          reason: 'the quoted span does not appear in the cited passage',
        };
      }
      try {
        const out = await auditClaim(claim, passage);
        modelCalls += 1;
        promptTokens += out.usage.promptTokens;
        outputTokens += out.usage.outputTokens;
        return {
          ...claim,
          verdict: out.data.verdict,
          check: 'model',
          reason: out.data.reason,
          latencyMs: out.latencyMs,
        };
      } catch (error) {
        return {
          ...claim,
          verdict: 'UNSUPPORTED',
          check: 'error',
          reason: `the auditor could not check this claim (${error.message})`,
        };
      }
    })
  );

  for (const claim of checked) results.push(claim);

  const unsupported = results.filter((c) => c.verdict === 'UNSUPPORTED');
  const partial = results.filter((c) => c.verdict === 'PARTIAL');
  const status = decideStatus(results);

  return { claims: results, status, unsupported, partial, modelCalls, promptTokens, outputTokens };
}

// The policy is deliberately one-way: anything unsupported withholds the whole
// answer. Exported so it can be tested without a model in the loop.
export function decideStatus(claims) {
  if (!claims.length) return 'refused';
  if (claims.some((c) => c.verdict === 'UNSUPPORTED')) return 'refused';
  if (claims.some((c) => c.verdict === 'PARTIAL')) return 'qualified';
  return 'verified';
}

export const REFUSAL_TEXT =
  'I am not answering this one. The answer I drafted did not survive its own audit, so what you would have read is a guess with citations attached.';

export const ABSTAIN_TEXT =
  'The sources I retrieved do not contain the answer to this, so I am not going to make one up.';
