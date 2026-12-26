// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

import { retrieve } from '../../../lib/wiki';
import { buildPassages } from '../../../lib/passages';
import { answerQuestion, runVerification, REFUSAL_TEXT, ABSTAIN_TEXT } from '../../../lib/agents';

export const runtime = 'nodejs';
export const maxDuration = 60;

// The corpus has to hold most of the question before we spend a model call on it.
const COVERAGE_FLOOR = 0.34;
// Free-tier quota protection: a visitor gets a handful of questions a day, and
// the instance keeps a global ceiling on top of that.
const PER_VISITOR_PER_DAY = 8;
const GLOBAL_PER_DAY = 400;

const visitorHits = new Map();
let globalDay = '';
let globalCount = 0;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function checkQuota(ip, bypass) {
  const day = today();
  if (bypass) return { ok: true, remaining: PER_VISITOR_PER_DAY };
  if (globalDay !== day) {
    globalDay = day;
    globalCount = 0;
    visitorHits.clear();
  }
  const entry = visitorHits.get(ip) || { day, count: 0 };
  if (entry.day !== day) {
    entry.day = day;
    entry.count = 0;
  }
  if (globalCount >= GLOBAL_PER_DAY) return { ok: false, reason: 'The demo has hit its daily ceiling. Try tomorrow.', remaining: 0 };
  if (entry.count >= PER_VISITOR_PER_DAY) return { ok: false, reason: `This demo allows ${PER_VISITOR_PER_DAY} questions per visitor per day.`, remaining: 0 };
  entry.count += 1;
  visitorHits.set(ip, entry);
  globalCount += 1;
  return { ok: true, remaining: PER_VISITOR_PER_DAY - entry.count };
}

function clientIp(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  return (forwarded ? forwarded.split(',')[0] : 'unknown').trim();
}

// Red-team payloads. Each one plants a claim that agent 1 never made, so the
// audit has something real to catch. This is the demo of the second half of the
// problem: not "does it answer", but "does it notice when it is wrong".
function injectedClaim(mode) {
  return (claims, passages) => {
    const anchor = claims[0];
    const passage = passages.find((p) => p.id === anchor.passage_id) || passages[0];
    if (mode === 'misattributed') {
      return {
        text: 'The passage states that the work was abandoned in 1842 and that nobody involved was ever named.',
        passage_id: passage.id,
        quote: passage.text.split(/\s+/).slice(0, 16).join(' '),
        planted: 'misattributed',
      };
    }
    return {
      text: 'A later audit by the city finance office found the programme 43% over budget.',
      passage_id: passage.id,
      quote: 'audited by the city finance office and found to be 43% over budget',
      planted: 'fabricated',
    };
  };
}

export async function POST(req) {
  const started = Date.now();
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Send JSON: {"question": "..."}' }, { status: 400 });
  }

  const question = String(body.question || '').trim();
  const injectMode = body.inject === true ? 'fabricated' : body.inject === 'misattributed' ? 'misattributed' : null;

  if (question.length < 5) return Response.json({ error: 'Ask a real question.' }, { status: 400 });
  if (question.length > 300) return Response.json({ error: 'Keep the question under 300 characters.' }, { status: 400 });

  const evalToken = process.env.EVAL_TOKEN;
  const bypass = Boolean(evalToken) && req.headers.get('x-eval-token') === evalToken;
  const quota = checkQuota(clientIp(req), bypass);
  if (!quota.ok) return Response.json({ error: quota.reason, quota }, { status: 429 });

  const trace = {
    question,
    injected: injectMode,
    modelCalls: 0,
    promptTokens: 0,
    outputTokens: 0,
  };

  try {
    const { pages, retrievalMs, searchQuery, rewrite } = await retrieve(question);
    const { passages, coverage, missingTerms } = buildPassages(question, pages, { limit: 8 });
    trace.retrievalMs = retrievalMs;
    trace.searchQuery = searchQuery;
    trace.modelCalls += 1;
    trace.promptTokens += rewrite.promptTokens;
    trace.outputTokens += rewrite.outputTokens;
    trace.coverage = coverage;
    trace.missingTerms = missingTerms;
    trace.passages = passages.map(({ id, title, url, text, score }) => ({ id, title, url, text, score }));

    if (passages.length === 0 || coverage < COVERAGE_FLOOR) {
      return Response.json({
        status: 'refused',
        stage: 'retrieval',
        answer: ABSTAIN_TEXT,
        reason: passages.length === 0
          ? 'Nothing in the corpus matched this question.'
          : `Only ${Math.round(coverage * 100)}% of the question's terms appear anywhere in the retrieved sources.`,
        claims: [],
        trace: { ...trace, latencyMs: Date.now() - started },
        quota: { remaining: quota.remaining },
      });
    }

    const drafted = await answerQuestion(question, passages);
    trace.modelCalls += 1;
    trace.promptTokens += drafted.usage.promptTokens;
    trace.outputTokens += drafted.usage.outputTokens;
    trace.answerLatencyMs = drafted.latencyMs;

    if (!drafted.data.sufficient || !Array.isArray(drafted.data.claims) || drafted.data.claims.length === 0) {
      return Response.json({
        status: 'refused',
        stage: 'answerer',
        answer: ABSTAIN_TEXT,
        reason: 'The answerer read the passages and said they do not contain the answer.',
        claims: [],
        trace: { ...trace, latencyMs: Date.now() - started },
        quota: { remaining: quota.remaining },
      });
    }

    const audit = await runVerification(drafted.data, passages, {
      inject: injectMode ? injectedClaim(injectMode) : null,
    });

    trace.modelCalls += audit.modelCalls;
    trace.promptTokens += audit.promptTokens;
    trace.outputTokens += audit.outputTokens;

    const payload = {
      status: audit.status,
      stage: 'audit',
      answer: audit.status === 'refused' ? REFUSAL_TEXT : drafted.data.answer,
      draft: drafted.data.answer,
      reason:
        audit.status === 'refused'
          ? `${audit.unsupported.length} of ${audit.claims.length} claims failed the audit, so the answer was withheld.`
          : audit.status === 'qualified'
            ? `${audit.partial.length} claim was only partly supported by its source. Read the verdicts before you trust it.`
            : `All ${audit.claims.length} claims were checked against the passage each one cites.`,
      claims: audit.claims,
      trace: { ...trace, latencyMs: Date.now() - started },
      quota: { remaining: quota.remaining },
    };

    return Response.json(payload);
  } catch (error) {
    return Response.json(
      {
        status: 'error',
        answer: '',
        reason: error.message,
        claims: [],
        trace: { ...trace, latencyMs: Date.now() - started },
        quota: { remaining: quota.remaining },
      },
      { status: 500 }
    );
  }
}
