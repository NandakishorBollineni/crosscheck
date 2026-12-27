# Crosscheck

A research agent that answers only from the passages it retrieved, and a second agent whose only job is to catch the first one making things up.

**Live demo:** https://crosscheck-iota-lac.vercel.app

Ask it something. Then press **Try to break it**, which plants a false claim in agent 1's draft and shows the auditor catching it.

**Walkthrough video:** https://drive.google.com/file/d/1eZe4xb5c6bU6ajKofwhVMmBlQjYwJmce/view (a copy also sits in this repository at [docs/walkthrough.mp4](docs/walkthrough.mp4))

## The problem this is built against

> Build a research agent that answers questions the open web can only answer in pieces. Then build a second agent whose only job is to catch the first one making things up.

## How it works

**Retrieval.** The question goes to Wikipedia search, the top three articles are pulled as plain text, and the text is cut into passages. Passages are ranked against the question by IDF-weighted term match. Each surviving passage gets a stable id (`P1`...`P6`) before any model sees it, so a citation is a pointer into a fixed set rather than a URL the model invented.

**Abstention happens before the model is called.** Coverage is the share of the question's content words that appear anywhere in the retrieved text. If coverage is under 34%, or nothing ranked, the request ends there with a refusal. No model call, nothing to hallucinate.

**Agent 1 (answerer).** Sees the passages and nothing else. Returns `{sufficient, answer, claims[]}` where every claim carries a `passage_id` and a `quote` copied word for word from that passage. If the passages are insufficient it returns `sufficient: false` and an empty claim list, and that is the answer.

**The code check.** Before any model judges anything, every quote is checked as a contiguous word sequence inside the passage it cites, and every `passage_id` is checked against the retrieved set. A quote that is not literally there is unsupported, full stop. A model asked to grade its own citation will approve a paraphrase of something it invented; the only reliable check on "is this text in the source" is a string check.

**Agent 2 (auditor).** One claim and one passage per call. It never sees agent 1's reasoning, the question, or the other claims, so it cannot reason its way into agreeing. It returns `SUPPORTED`, `PARTIAL` or `UNSUPPORTED` with a reason, and is instructed to be strict about numbers, dates, names and units.

**The policy.** Any `UNSUPPORTED` and the whole answer is withheld: the user gets a refusal, not a softened version. `PARTIAL` anywhere and the answer is shown labelled, with the verdicts visible. All supported and it is marked verified. Fail closed, then explain.

## What was added that wasn't asked for

The obvious build is a second model call that reviews the answer. That is the weakest version of the second agent, because both agents are the same model reading the same prose, and the reviewer's instinct is to agree. Three things came out of taking that seriously:

1. **The quote is verified in code, not by a model.** The auditor only judges whether a passage supports a claim. Whether the quoted text exists is not a matter of opinion, so it is not given to a model.
2. **The auditor is kept blind.** One claim, one passage, no question, no sibling claims. A verifier that sees the whole answer inherits its framing.
3. **"Try to break it" is a button, not a claim in a README.** It plants a bad claim at request time, so anyone can watch the refusal happen instead of taking the author's word for it. Two modes: a fabricated quote (caught in code) and a real quote attached to a false statement (caught by the auditor).

The eval set is built the same way: half the cases have no answer in the corpus, and the test passes only if the system refuses them.

## Evaluation

Ten questions plus two red-team injections, run against the deployed instance. The four unanswerable questions have been refused in every run. Three cases in the most recent run did not pass, and none of them is a wrong answer:

- One is the code check doing its job on a true fact: the answer agent cited a span that was not literally in the passage it pointed at, so the claim was marked unsupported and the answer withheld. The rule is strict on purpose, and this is what strictness costs.
- One was a Wikipedia rate limit: the request never reached the auditor.
- One never ran the injection because the answer agent abstained on that question in that run, so there was no draft to plant a false claim in.

A keyless unit suite covers the two pieces that must not depend on a model's opinion, including a fabricated figure, the right words in the wrong order, an empty quote and a single unsupported claim refusing the whole answer.

## Limits, stated plainly

- Wikipedia only. It is an open corpus, not the whole web, and a question whose answer lives in a paper or a PDF will be refused rather than answered.
- The 34% coverage floor is a blunt instrument. It refuses some answerable questions phrased with unusual words, which is the failure direction chosen on purpose.
- Claim extraction is a model output, so a claim that quietly merges two passages can pass as supported by the one it cites.
- The per-visitor cap is in memory, so it resets when a serverless instance recycles. It protects a free model quota; it is not access control.

## Screenshot

![The Crosscheck home page: a question box, sample questions, and the Try to break it mode that plants a false claim.](docs/screenshot.png)

## Source and licence

This repository is the public overview of the project: description, demo, walkthrough video and licence. The source code is private.

All rights reserved. No permission is granted to copy, modify, distribute, sublicense or reuse the project or the material here without prior written permission. See [LICENSE](LICENSE).
