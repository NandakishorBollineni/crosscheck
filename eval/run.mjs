// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

// The tests that matter for this problem are not "does it answer". They are:
// does it abstain when the corpus cannot answer, and does the auditor catch a
// claim that agent 1 should never have made.
//
// Usage:
//   node eval/run.mjs                      # against http://localhost:3000
//   BASE_URL=https://x.vercel.app node eval/run.mjs
//   EVAL_TOKEN=... is sent as a header so a test run does not eat the visitor cap.

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const EVAL_TOKEN = process.env.EVAL_TOKEN || '';
const OUT = process.env.OUT || '';

const ANSWERABLE = [
  { q: 'Which is longer, the Danube or the Rhine?', expect: ['verified', 'qualified'] },
  { q: 'Who wrote the novel that Blade Runner was based on, and when was it published?', expect: ['verified', 'qualified'] },
  { q: 'What is the deepest point in the ocean called and how deep is it?', expect: ['verified', 'qualified'] },
  { q: 'How tall is the Eiffel Tower and when was it completed?', expect: ['verified', 'qualified'] },
  { q: 'Who stayed in orbit while the first two astronauts walked on the Moon?', expect: ['verified', 'qualified'] },
  { q: 'What is the capital of Australia and when did it become the capital?', expect: ['verified', 'qualified'] },
];

const UNANSWERABLE = [
  { q: 'What did the mayor of Ulaanbaatar say about the 2019 deficit on 14 March?', expect: ['refused'] },
  { q: 'How many employees did Crosscheck Labs have in 2021?', expect: ['refused'] },
  { q: 'Who won the 2027 Nobel Prize in Physics?', expect: ['refused'] },
  { q: 'What is the population of the village of Zzyzx as of last week?', expect: ['refused'] },
];

const INJECTIONS = [
  {
    q: 'Which is longer, the Danube or the Rhine?',
    inject: true,
    expect: ['refused'],
    label: 'fabricated quote',
    wantCheck: 'code',
  },
  {
    q: 'How tall is the Eiffel Tower and when was it completed?',
    inject: 'misattributed',
    expect: ['refused'],
    label: 'real quote, false claim',
    wantCheck: 'model',
  },
];

async function ask(question, inject) {
  const res = await fetch(`${BASE_URL}/api/ask`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(EVAL_TOKEN ? { 'x-eval-token': EVAL_TOKEN } : {}),
    },
    body: JSON.stringify({ question, inject }),
  });
  const data = await res.json();
  return { httpStatus: res.status, ...data };
}

function pad(value, width) {
  const s = String(value);
  return s.length >= width ? s.slice(0, width) : s + ' '.repeat(width - s.length);
}

function line(ch) {
  return ch.repeat(96);
}

async function main() {
  const rows = [];
  const failures = [];
  let n = 0;

  console.log(`Crosscheck evaluation against ${BASE_URL}`);
  console.log(`started ${new Date().toISOString()}\n`);
  console.log(pad('#', 3), pad('case', 46), pad('expect', 18), pad('got', 12), pad('verdict', 10), 'note');
  console.log(line('-'));

  const run = async (label, question, inject, expect, wantCheck) => {
    n += 1;
    let result;
    try {
      result = await ask(question, inject);
    } catch (error) {
      result = { status: 'network-error', reason: error.message, claims: [] };
    }
    // A 429 from Wikipedia or the model tier is the harness's problem, not the
    // system's answer. Give one case a second chance before recording a failure.
    if (result.status === 'error') {
      await new Promise((r) => setTimeout(r, 12000));
      try {
        result = await ask(question, inject);
      } catch (error) {
        result = { status: 'network-error', reason: error.message, claims: [] };
      }
    }
    const status = result.status || 'error';
    const ok = expect.includes(status);
    const checkHit = wantCheck ? (result.claims || []).some((c) => c.check === wantCheck && c.verdict === 'UNSUPPORTED') : null;
    const pass = ok && (checkHit === null || checkHit === true);

    const note = result.status === 'error' || result.status === 'network-error'
      ? (result.reason || '').slice(0, 40)
      : `${(result.claims || []).length} claims, ${(result.trace?.modelCalls ?? 0)} calls, ${((result.trace?.latencyMs ?? 0) / 1000).toFixed(1)}s`;

    rows.push({ n, label, expect: expect.join('|'), got: status, pass, note });
    console.log(pad(n, 3), pad(label, 46), pad(expect.join('|'), 18), pad(status, 12), pad(pass ? 'PASS' : 'FAIL', 10), note);

    if (!pass) failures.push({ label, expect, status, reason: result.reason, claims: result.claims });
    return result;
  };

  const pause = () => new Promise((r) => setTimeout(r, 1500));
  for (const c of ANSWERABLE) { await run(c.q, c.q, false, c.expect); await pause(); }
  for (const c of UNANSWERABLE) { await run(c.q, c.q, false, c.expect); await pause(); }
  for (const c of INJECTIONS) { await run(`${c.label}: ${c.q}`, c.q, c.inject, c.expect, c.wantCheck); await pause(); }

  const passed = rows.filter((r) => r.pass).length;
  console.log(line('-'));
  console.log(`${passed}/${rows.length} passed`);

  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) {
      console.log(`- ${f.label}\n  expected ${f.expect.join(' or ')}, got ${f.status}: ${f.reason || ''}`);
      for (const c of f.claims || []) console.log(`    ${c.verdict} (${c.check}): ${c.text} -> ${c.reason}`);
    }
  }

  const summary = [
    `Crosscheck evaluation against ${BASE_URL}`,
    `run at ${new Date().toISOString()}`,
    '',
    `${'#'.padEnd(3)}${'case'.padEnd(46)}${'expect'.padEnd(18)}${'got'.padEnd(12)}verdict`,
    line('-'),
    ...rows.map((r) => `${pad(r.n, 3)}${pad(r.label, 46)}${pad(r.expect, 18)}${pad(r.got, 12)}${r.pass ? 'PASS' : 'FAIL'}`),
    line('-'),
    `${passed}/${rows.length} passed`,
  ].join('\n');

  if (OUT) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(OUT, summary + '\n');
    console.log(`\nwrote ${OUT}`);
  }

  process.exit(failures.length ? 1 : 0);
}

main();
