// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

// Unit tests for the parts that must not depend on a model's opinion:
// does the quoted span actually exist in the passage, and does the policy fail
// closed. These run with no API key and no network.
//
//   node eval/unit.mjs

import { quoteFoundInPassage, decideStatus } from '../lib/agents.js';

const PASSAGE = `The Danube is the second-longest river in Europe, after the Volga in Russia.
It flows through much of Central and Southeastern Europe, from the Black Forest into the Black Sea.
Its longest headstream, the Breg, rises in the Black Forest.`;

const cases = [];
function check(name, actual, expected) {
  const pass = actual === expected;
  cases.push({ name, actual, expected, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  (got ${actual}, expected ${expected})`);
}

// --- the quote check -------------------------------------------------------
check('verbatim span is found', quoteFoundInPassage('second-longest river in Europe', PASSAGE), true);
check('punctuation and case do not defeat it', quoteFoundInPassage('THE DANUBE IS THE SECOND LONGEST RIVER', PASSAGE), true);
check('span crossing a sentence break is found', quoteFoundInPassage('after the Volga in Russia It flows through much', PASSAGE), true);
check('invented figure is rejected', quoteFoundInPassage('found to be 43% over budget', PASSAGE), false);
check('real words, wrong order is rejected', quoteFoundInPassage('river Europe second the longest', PASSAGE), false);
check('empty quote is rejected', quoteFoundInPassage('', PASSAGE), false);
check('quote longer than the passage is rejected', quoteFoundInPassage(PASSAGE + ' extra words here', PASSAGE), false);

// --- the policy ------------------------------------------------------------
check('all supported is verified', decideStatus([
  { verdict: 'SUPPORTED' }, { verdict: 'SUPPORTED' },
]), 'verified');
check('one unsupported refuses the whole answer', decideStatus([
  { verdict: 'SUPPORTED' }, { verdict: 'UNSUPPORTED' }, { verdict: 'SUPPORTED' },
]), 'refused');
check('partial is surfaced, not hidden', decideStatus([
  { verdict: 'SUPPORTED' }, { verdict: 'PARTIAL' },
]), 'qualified');
check('no claims refuses', decideStatus([]), 'refused');

const failed = cases.filter((c) => !c.pass);
console.log(`\n${cases.length - failed.length}/${cases.length} passed`);
if (failed.length) {
  for (const f of failed) console.log(`  FAILED: ${f.name}`);
  process.exit(1);
}
