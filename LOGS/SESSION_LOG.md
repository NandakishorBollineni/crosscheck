# Session log

This was built with an AI coding agent driven from a terminal. The log below is condensed from the actual session: what I asked for, what came back, where I rejected it and what changed. It is edited for length, not for looks.

---

**1. Start with the corpus, not the agent.**

> "Retrieval first. Pick a corpus that is genuinely open and needs no key, and that forces multi-source answers. Wikipedia search plus plain-text extracts. Give me passages with stable ids before any model call, because I want citations to be pointers into a fixed set, not URLs the model writes."

Rejected the first idea of a single-page fetch: one article cannot answer "which is longer, the Danube or the Rhine", and the problem is about answers assembled from pieces.

**2. Make abstention free.**

> "Coverage floor before the model call. If the question's terms are not in the retrieved text, refuse there. I do not want a model call that exists only to decide it has nothing."

This is the reason a nonsense question costs zero tokens.

**3. The verifier, first version: rejected.**

> Agent proposed: one call that shows agent 2 the question, the answer and the passages, and asks it to review.

> "No. That is the same model reading the same prose with the same framing, and it will agree. Split it: one claim and one passage per call, no question, no sibling claims. And the quote check is not a model job at all, that is a string check. If the quoted text is not in the passage, it is unsupported no matter what the auditor thinks."

This is the change that matters in the whole build. Two layers: code for existence, model for support.

**4. Fail closed, and say why.**

> "One unsupported claim and the answer is withheld, not caveated. But do not hide the draft: show what agent 1 wrote and which claim killed it. A refusal nobody can inspect is just a different kind of black box."

**5. Make the catch demonstrable.**

> "Add a red-team switch on the request. It plants a claim agent 1 never made: one with a fabricated quote, one with a real quote and a false statement. I want the demo to be a button, not a paragraph in a README."

The second mode exists because the first is caught by the string check, and I wanted the model auditor to have to earn its place.

**6. Tests that can fail.**

> "Half the eval set is questions the corpus cannot answer. The run passes only if those are refused. Then two injections, asserting the refusal and asserting which layer caught it."

A test suite that only checks the happy path would have passed the version I rejected in step 3.

**7. Deploy.**

> "Vercel, Node runtime, maxDuration 60 so the parallel audit does not get cut off. Per-visitor cap of eight questions a day, global ceiling on top, because this runs on a free Gemini key and I would rather throttle than have it die mid-review."

Audit calls run in parallel rather than in a loop; six sequential model calls would blow a serverless timeout.

---

## What I would do next with another day

- A second corpus (arXiv or a docs site) so "the open web answers this in pieces" is not just Wikipedia's pieces.
- Cache retrieval per question, so the same question costs one model call instead of seven.
- Store every refused answer with its failing claim. The refusals are the most informative data this thing produces.

---

**8. The interface was wrong, and that came back as feedback.**

The first build was one dense page: input, answer, a table, a source list, all crammed into a single column. It answered correctly and read like a debug view. Rewritten as a product surface: masthead, one hero line, one field, one primary action, then the answer as the main object with the audit and the evidence living inside it rather than beside it. Split into components with their own stylesheets, and checked at 1440 and 390 wide with screenshots before calling it done.

The lesson I would write down for myself: correctness is not the deliverable. A verifier nobody wants to look at does not get used, and the refusal is the most important screen in the product, so it should be the calmest one, not the loudest.

**9. Two retrieval bugs found by the eval, not by reading the code.**

Wikipedia's extracts endpoint returns one page per request unless you ask for intros, so multi-hop questions were quietly being answered from a single article. And a question phrased the way a person speaks ("who stayed in orbit while the first two astronauts walked on the Moon") matches the wrong mission, so the question is now rewritten into a search query first. Both are retrieval-side. The audit did not change.
