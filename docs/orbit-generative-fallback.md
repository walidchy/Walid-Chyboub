# A generative fallback for Orbit: findings and a design

Status: investigated, not built. It needs a decision from Walid (a provider, a key and a monthly cap) and a server function, and the brief for this round was to leave the Vercel setup alone.

## What Orbit does today

Every answer is written in `demos/orbit/knowledge.mjs` from facts the site and the CV state, recorded once in Orbit's voice, and found in the browser by `understand.mjs`. Nothing leaves the page and nothing is generated, so Orbit cannot invent experience, metrics or skills. A question it cannot place gets "I do not know that one", with what it can talk about. Personal questions (salary, teamwork, notice period) are handed to Walid.

This round widened the local path instead of replacing it: summaries for recruiters, two-part questions, follow-ups from the answer on screen, French and Darija. The questions in the brief are all answered locally.

## Where a model would help, and where it would not

It would help with questions that combine facts in ways nobody wrote down ("which project would suit a fintech team?", "explain the difference between how DevBrain and NotebookCW cite sources"). It would not help with facts that are not in the portfolio: a model has no more to say about those than the local engine, and is far more likely to say something anyway.

It also changes the voice. Recorded clips cannot speak generated text, so a generated answer is either read by the browser's speech synthesis (a different voice, varying by device) or synthesised on a server (more cost, more latency). The honest design shows a generated answer as text, marked as generated, and keeps the recorded voice for what is recorded.

## Design, if it is built

1. **Local first.** `understand()` answers. Only when it returns "unknown" and the visitor has asked a real question does the page call the endpoint.
2. **A server function on the same origin** (`/api/orbit`). The key lives in an environment variable on the host and never reaches the browser. The function accepts a question of at most 240 characters and nothing else: no history, no system text from the client.
3. **Strict grounding.** The function sends the model the public knowledge base (the `index` of `knowledge.mjs`: 336 answers, about 5,500 words with the small talk, which can be left out) as its only source, with the instruction to answer in two or three sentences from that text alone, to name the answer it used, and to reply with a fixed refusal when the text does not cover the question. The page shows the answer with the cards of the records it cites; an answer that cites none is discarded and the visitor gets the usual "I do not know that one".
4. **Limits.** A per-address rate limit (for example 10 questions an hour), a daily ceiling for the whole site after which the endpoint answers "unavailable" and the page stays local, a small model, a low output cap (about 150 tokens), and a hard monthly budget set at the provider.
5. **No personal data.** Questions are not stored. The function logs counts only.
6. **A visible label.** "Generated from Walid's portfolio" under the answer, in the same blue, so a visitor can tell a written answer from a generated one.
7. **Tests.** The endpoint mocked in the browser tests: unknown question → call → grounded answer shown; refusal → local unknown; rate limit → local unknown; no key → the endpoint is never called.

## Recommendation

Hold off. The local engine now answers the recruiter questions, and each new written answer costs a few minutes with `tools/voice.py`. A better next step than a model is to write the answers that turn out to be missing: when someone reports a question Orbit could not answer, add it to `knowledge.mjs` and record it. If the fallback is wanted later, the design above keeps it optional: without a key the site behaves exactly as it does now.

## Since then

On 28 December 2026 the recommendation was followed: the missing answers were written instead of a model being called. Everyday talk, orders, sums, the time, drawings, names, a few games and questions about several projects at once are answered in the page (see “Everyday talk” and “Worked out on the spot” in the [engineering notes](engineering-notes.md)). What is left for a model is what was left before: open questions that combine facts in ways nobody wrote down, and general knowledge, which Orbit declines.
