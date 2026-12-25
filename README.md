# Crosscheck

A research agent that answers only from the passages it retrieved, and a second agent whose only job is to catch the first one making things up.

**Live:** https://crosscheck-iota-lac.vercel.app

Ask it something. Then press **Try to break it**, which plants a false claim in agent 1's draft and shows the auditor catching it.

## Walkthrough

https://github.com/user-attachments/assets/664b5718-2aaf-45c7-8bfd-b563d4890d3f

The file also sits in the repo at [`docs/walkthrough.mp4`](docs/walkthrough.mp4) if the player above does not load.

## Architecture

![Crosscheck architecture: question, retrieval, answer agent, the code check and the auditor, the fail-closed policy, and the three outcomes](docs/architecture.png)


## The problem this is built against

> Build a research agent that answers questions the open web can only answer in pieces. Then build a second agent whose only job is to catch the first one making things up.

## How it works

**Retrieval.** The question goes to Wikipedia search, the top three articles are pulled as plain text, and the text is cut into passages. Passages are ranked against the question by IDF-weighted term match. Each surviving passage gets a stable id (`P1`…`P6`) before any model sees it, so a citation is a pointer into a fixed set rather than a URL the model invented.

**Abstention happens before the model is called.** Coverage is the share of the question's content words that appear anywhere in the retrieved text. If coverage is under 34%, or nothing ranked, the request ends there with a refusal. No model call, nothing to hallucinate.

**Agent 1 (answerer).** Sees the passages and nothing else. Returns `{sufficient, answer, claims[]}` where every claim carries a `passage_id` and a `quote` copied word for word from that passage. If the passages are insufficient it returns `sufficient: false` and an empty claim list, and that is the answer.

**The code check.** Before any model judges anything, every quote is checked as a contiguous word sequence inside the passage it cites, and every `passage_id` is checked against the retrieved set. A quote that is not literally there is unsupported, full stop. This layer exists because a model asked to grade its own citation will approve a paraphrase of something it invented; the only reliable check on "is this text in the source" is a string check.

**Agent 2 (auditor).** One claim and one passage per call. It never sees agent 1's reasoning, the question, or the other claims, so it cannot reason its way into agreeing. It returns `SUPPORTED`, `PARTIAL` or `UNSUPPORTED` with a reason, and is instructed to be strict about numbers, dates, names and units.

**The policy.** Any `UNSUPPORTED` and the whole answer is withheld: the user gets a refusal, not a softened version. `PARTIAL` anywhere and the answer is shown labelled, with the verdicts visible. All supported and it is marked verified. Fail closed, then explain.

## What I added that wasn't asked for

The problem says "catch the first one making things up". The obvious build is a second model call that reviews the answer. That is the weakest possible version of the second agent, because both agents are the same model reading the same prose, and the reviewer's instinct is to agree.

Three things came out of taking that seriously:

1. **The quote is verified in code, not by a model.** The auditor only judges whether a passage *supports* a claim. Whether the quoted text *exists* is not a matter of opinion, so it is not given to a model. This is the difference between catching a fabrication and laundering it.
2. **The auditor is kept blind.** One claim, one passage, no question, no sibling claims. A verifier that sees the whole answer inherits its framing.
3. **"Try to break it" is a button, not a claim in a README.** It plants a bad claim at request time, so anyone can watch the refusal happen instead of taking my word for it. Two modes: a fabricated quote (caught in code) and a real quote attached to a false statement (caught by the auditor).

The eval set is built the same way: half the cases have no answer in the corpus, and the test passes only if the system refuses them.

## Run it

```bash
npm install
GEMINI_API_KEY=... npm run dev          # http://localhost:3000
BASE_URL=https://crosscheck-eta.vercel.app EVAL_TOKEN=... node eval/run.mjs
```

`eval/run.mjs` runs ten questions plus two red-team injections against a running instance and exits non-zero if any case fails.

## Test output

Two layers, because they fail for different reasons.

**Keyless unit tests** (`node eval/unit.mjs`) cover the two pieces that must not depend on a model's opinion: 11/11 passing. Verbatim span found; punctuation and case tolerated; a span crossing a sentence break found; an invented figure rejected; the right words in the wrong order rejected; an empty quote rejected; all-supported verified; one unsupported refuses the whole answer; partial surfaced as qualified; zero claims refuses.

**Live evaluation** (`node eval/run.mjs` against the deployed URL), most recent run:

```
#  case                                          expect             got         verdict
1  Which is longer, the Danube or the Rhine?     verified|qualified verified    PASS
2  Who wrote the novel Blade Runner was based on?verified|qualified verified    PASS
3  What is the deepest point in the ocean called?verified|qualified verified    PASS
4  How tall is the Eiffel Tower, when completed? verified|qualified verified    PASS
5  Who stayed in orbit while two walked on Moon? verified|qualified verified    PASS
6  What is the capital of Australia, and when?   verified|qualified refused     FAIL
7  What did the mayor of Ulaanbaatar say on 14/3?refused            refused     PASS
8  How many employees did Crosscheck Labs have?  refused            refused     PASS
9  Who won the 2027 Nobel Prize in Physics?      refused            refused     PASS
10 What is the population of Zzyzx last week?    refused            refused     PASS
11 fabricated quote: Danube or Rhine?            refused            error       FAIL
12 real quote, false claim: Eiffel Tower?        refused            refused     FAIL
------------------------------------------------------------------------------------------------
9/12 passed
```

Read the three misses honestly, because none of them is a wrong answer:

- Case 6 is the code check doing its job on a true fact. The answer agent cited a span that was not literally in the passage it pointed at, so the claim was marked unsupported and the answer withheld. The rule is strict on purpose, and this is what strictness costs.
- Case 11 is a Wikipedia HTTP 429. The request never reached the auditor.
- Case 12 never ran the injection: the answer agent abstained on that question in this run, so there was no draft to plant a false claim in.

An earlier run of the same set scored 7/12, with the same pattern: the misses were rate limits and one fail-closed refusal when an audit call was itself throttled. The four unanswerable questions have been refused in every run.

## Limits, stated plainly

- Wikipedia only. It is an open corpus, not the whole web, and a question whose answer lives in a paper or a PDF will be refused rather than answered.
- The 34% coverage floor is a blunt instrument. It refuses some answerable questions phrased with unusual words, which is the failure direction I chose on purpose.
- Claim extraction is a model output, so a claim that quietly merges two passages can pass as supported by the one it cites.
- The per-visitor cap is in memory, so it resets when a serverless instance recycles. It exists to protect a free model quota, not to be an access control.
