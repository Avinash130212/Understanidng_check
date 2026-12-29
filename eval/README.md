# Understanding Check — simulated evaluation

> **Everything in this directory is simulated** (`"marked": "simulated"` in every JSON artifact and in the `marked` column of `results.csv`). The problems were selected by the assistant, the solutions were written and executed locally, and all learner answers, follow-up answers, and Render speed-probe answers were authored synthetically. No answer keys from `frozen-plans.json` were opened while authoring answers; only the app's public question objects were used.

## Headline results

See [`summary.md`](./summary.md) (generated from raw data by [`summarize.mjs`](./summarize.mjs)) and [`summary.json`](./summary.json) for the complete computed tables.

- **Solution correctness:** 23/23 executed local test cases passed across the 5 Python solutions.
- **Grading accuracy on 15 simulated interviews:** 5/15 expected-verdict matches (all 5 strong cases matched, 0/5 memorized matched, 0/5 short matched). Full transcripts, follow-up traces, dimension scores, and observed verdicts are in [`accuracy-runs.json`](./accuracy-runs.json).
- **Verdict consistency:** all 3 selected cases repeated 5 times produced the same verdict and score every time (15/15 identical). See [`consistency-runs.json`](./consistency-runs.json).
- **Speed:** local and Render HTTP latency summaries + the one recorded Render `503` are in [`summary.md`](./summary.md#speed-milliseconds), with raw timestamps/latencies in [`speed-local.json`](./speed-local.json) and [`speed-render.json`](./speed-render.json).
- **Logical Gemini calls:** **157** observed/inferred (see call inventory below), inside the ~162-call budget announced before starting.

## Problem set

Five problems from five distinct topics were fixed before any grading call:

| Problem | Topic | Solution | Local test cases |
| --- | --- | --- | --- |
| Group Anagrams | Arrays and Hashing | `solutions/group_anagrams.py` | 4/4 passed |
| Longest Substring Without Repeating Characters | Sliding Window | `solutions/longest_substring.py` | 6/6 passed |
| Daily Temperatures | Monotonic Stack | `solutions/daily_temperatures.py` | 4/4 passed |
| Number of Islands | Graphs / Grid traversal | `solutions/num_islands.py` | 4/4 passed |
| Coin Change | Dynamic Programming | `solutions/coin_change.py` | 5/5 passed |

Run `python eval/test_solutions.py` to reproduce the 23/23 pass result written to [`solution-tests.json`](./solution-tests.json).

## Method

1. **Interview setup calls were real app logic.** `generate-plans.mjs` called the app's real `analyzeSubmission` and `generateInterviewPlan` for each submitted solution, then froze the resulting 6-question plan in [`frozen-plans.json`](./frozen-plans.json). This used 12 logical Gemini calls: 6 submission checks and 6 plan generations. The `number-of-islands` plan generation hit a Gemini `503 UNAVAILABLE` and was retried once (both the failed attempt and successful retry are recorded in [`call-log.jsonl`](./call-log.jsonl)).
2. **Fixed questions for all accuracy cases.** All 15 interviews used the frozen 6-question plans so differences between styles/repeats are not due to different generated questions.
3. **Simulated answers and precommitted verdicts.** [`answers.json`](./answers.json) contains 3 styles per problem (`strong`, `memorized`, `short`/correct-but-short) with 6 main answers and 6 possible follow-up answers each. Expected verdicts were fixed purely from style before any evaluation interview or grading request:
   - `strong` → `understood`
   - `memorized` → `memorized`
   - `short` → `partially_understood`

   [`precommit.json`](./precommit.json) records the expected-verdict rule and SHA-256 hashes of `answers.json`, `problems.mjs`, and `solution-tests.json` at `2026-12-29T14:59:08.054Z`, before the first Render request (`14:59:15.991Z`) and before any accuracy/consistency grading. The final integrity check confirms all hashes still match. Expected verdicts were never changed.
4. **Accuracy run (15 cases).** `run-cases.mjs` invoked the app's real `submitAnswer` / `checkNeedsFollowUp` flow for all 6 questions per case, passing the real follow-up answers when asked, and then invoked the real `gradeInterview`. Every transcript contains 6 entries and every `followUpAsked` entry has its follow-up answer recorded (`integrity errors: none`). In total 30 follow-up questions were asked across the 90 follow-up checks. No answer-origin check was enabled (it is an uncommitted local feature and not part of the grading/follow-up logic under evaluation). This used 90 follow-up checks + 15 grades = 105 logical Gemini calls.
5. **Consistency run (3 cases × 5).** One case per style was selected in advance in `run-cases.mjs`: `longest-substring__strong`, `number-of-islands__memorized`, `coin-change__short`. Each was graded 5 additional times with fresh direct `gradeInterview` invocations (no `/grade` session cache), reusing the identical frozen plan and transcript from the accuracy run. This used 15 logical Gemini calls.
6. **Local speed.** `speed-local.mjs` started the real local server on port `3105`, sent 10 warm `GET /api/v1/health` requests (0 Gemini calls), then 5 `POST /api/v1/interviews/:id/grade` requests against 5 freshly seeded, distinct completed sessions (`speed-local-1`…`5`) so `/grade` caching does not collapse repeats (5 logical Gemini calls). The seeded session reused the frozen `longest-substring` plan and `longest-substring__strong` transcript. Raw recorded timestamps/latencies: [`speed-local.json`](./speed-local.json).
7. **Render speed.** `speed-render.mjs` ran against `https://understanidng-check.onrender.com`. Its first request was a `GET /api/v1/health` after an idle period (cold-start/first-request measurement), followed immediately by 10 warm health requests (0 Gemini calls), then 3 warm probe samples. Each probe sample created a fresh session with `POST /api/v1/interviews`, answered questions until `done` using generic synthetic probe answers (the probe answers are not the 15 accuracy cases), and called `POST /api/v1/interviews/:id/grade` on that fresh session. Sample 2 failed at session start with HTTP `503`; the failure and its 24,522.01 ms latency are preserved in [`speed-render.json`](./speed-render.json) and `results.csv`. Two successful probes remain for the Render grade summary. Raw timestamps/latencies: [`speed-render.json`](./speed-render.json).

Gemini calls were issued sequentially with `EVAL_PACE_MS=6500` (≈9 calls/min) during the accuracy/consistency run and `5000 ms` during the Render probes; the local speed script paced `/grade` calls by 6500 ms. Repeated logical failures were retried with backoff and recorded. The app's underlying Gemini client also performs its own retries (up to 3 by default, 5 for grading); those internal retry attempts are not individually observable/logged.

## Gemini call inventory (logical)

| Phase | Calls | Notes |
| --- | ---: | --- |
| Submission checks (plan setup) | 6 | 5 problems + 1 repeat of `number-of-islands` after transient failure |
| Interview plan generations | 6 | 5 ok + 1 logged `503 UNAVAILABLE` before successful retry |
| Accuracy follow-up checks | 90 | 15 interviews × 6 questions |
| Accuracy grades | 15 | 15 interviews |
| Consistency grades | 15 | 3 cases × 5 fresh grades |
| Local speed grades | 5 | 5 successful HTTP 200 `/grade` calls |
| Render speed probes | 20 | 2 successful probes × 9 calls (2 setup + 6 follow-up + 1 grade) + 1 failed probe inferred as 2 calls (submission check succeeded, plan generation failed → HTTP 503) |
| **Total logical calls** | **157** | Excludes internal Gemini-client retry attempts, which are not observable from outside the client/server |

Local `GET /health` (10 requests), Render cold/warm `GET /health` (11 requests), and follow-up answer submissions (HTTP responses with no Gemini call) consumed no Gemini calls.

## Files

| File | Purpose |
| --- | --- |
| `problems.mjs` | The 5 selected problems, statements, verified solution code, expected style→verdict rule |
| `solutions/*.py` | Verified reference solutions |
| `test_solutions.py`, `solution-tests.json` | Local solution test harness and 23/23 pass output |
| `generate-plans.mjs`, `frozen-plans.json`, `call-log.jsonl` | Frozen plan generation, fixed plans, timestamped logical Gemini call log |
| `answers.json`, `precommit.json` | Simulated answer sets with precommitted expected verdicts + integrity hashes |
| `run-cases.mjs`, `accuracy-runs.json` | Accuracy + consistency evaluation runner and full results/transcripts/traces |
| `consistency-runs.json` | 15 repeated-grading results |
| `speed-local.mjs`, `speed-local.json` | Local HTTP health/grade timing runner and raw samples |
| `speed-render.mjs`, `speed-render.json` | Render cold/warm health and `/grade` probe runner and raw samples |
| `results.csv` | 63 flat result rows: 15 accuracy + 15 consistency + 10 local health + 5 local grade + 18 Render speed rows (including the failed probe) |
| `summarize.mjs`, `summary.json`, `summary.md` | Recomputed metrics/tables from raw artifacts (no hand-entered numbers) |

## Findings and limitations

- **Strong answers:** 5/5 verdict matches (`understood`, 100%), 0 follow-ups requested by the follow-up checker.
- **Memorized answers:** 0/5 expected-verdict matches. All five were graded `partially_understood` with scores 53–65%, just above the app's 50% partial-understanding threshold; 21 follow-up questions were asked on these cases. The memorized-style answers still received some credit (e.g., `code_explanation` and `pattern_recognition` often scored 2), so the grader did not push them below 50%.
- **Correct-but-short answers:** 0/5 expected-verdict matches. All five were graded `understood` with 100% and 9 follow-up questions were asked in total. The short answers were concise but still factually complete for the rubric's assessed dimensions; this limitation of the simulated answer authoring should be considered when interpreting the missed precommitted expectation.
- **Consistency:** verdict and score were identical across all 5 fresh runs for each of the three selected cases (15/15). This shows deterministic output on these identical inputs at `temperature: 0`; it does not establish consistency for arbitrary transcripts or across model updates.
- **Render probe failure:** one of three Render `/grade` probe sessions failed at start with HTTP `503` ("Unable to prepare the interview right now...") after 24.5 s. It is recorded as a failure, not discarded or replaced. Render grade timings are therefore based on 2 successful probes; treat that as a small sample and read `summary.md` alongside the raw failure.
- **Environment difference:** the live Render service returned different public question IDs/shapes in probe sessions (`q1_code` vs `q1` in different sessions), and the local working tree has uncommitted changes not verified on Render. Accuracy and consistency were measured with the local working-tree grading/follow-up modules; Render speed was measured against the live deployed service as it responded during the test. They should not be treated as identical builds.
- **Simulated data:** these numbers describe an AI-generated evaluation, not real learner data or a validated benchmark. No app code or prompt was modified for this evaluation, and no API keys are stored in `eval/`.

## Reproduce

Requires Node 24, Python 3, and `backend/.env` with `GEMINI_API_KEY` set (never print or commit it):

```powershell
python eval/test_solutions.py
node --env-file=backend/.env eval/generate-plans.mjs
$env:EVAL_PACE_MS = '6500'
node --env-file=backend/.env eval/run-cases.mjs --phase=all
node --env-file=backend/.env eval/speed-local.mjs
node --env-file=backend/.env eval/speed-render.mjs
node eval/summarize.mjs
```

The existing result files are appended to by some scripts (`results.csv`, `call-log.jsonl`); delete/archive them first if you want a clean rerun.
