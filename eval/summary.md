# Understanding Check Evaluation Summary (simulated)

Generated at: 2026-12-29T15:29:10.879Z

All problems, solutions, answer transcripts, follow-up answers, and probe answers in this evaluation are **simulated**.

## Integrity

Expected verdicts were fixed in `answers.json` before accuracy/consistency grading and hash-locked at 2026-12-29T14:59:08.054Z.
- `answers.json` matches precommit hash: **true**
- `solution-tests.json` matches precommit hash: **true**
- `problems.mjs` matches precommit hash: **true**

## Problem set and solution verification

| Problem | Topic | Fixed questions |
| --- | --- | --- |
| Group Anagrams | Arrays and Hashing | 6 |
| Longest Substring Without Repeating Characters | Sliding Window | 6 |
| Daily Temperatures | Monotonic Stack | 6 |
| Number of Islands | Graphs and Grid Traversal | 6 |
| Coin Change | Dynamic Programming | 6 |

Executed solution tests: **23/23** passed, 0 failed.

## Grading accuracy (15 simulated interviews)

Completed: **15/15**, expected-verdict matches: **5/15**, error attempts: 0, follow-up questions asked by the real follow-up checker: 30/90 checks.

| Case | Style | Expected | Observed | Score % | Match | Follow-ups asked |
| --- | --- | --- | --- | --- | --- | --- |
| group-anagrams__strong | strong | understood | understood | 100 | true | 0 |
| group-anagrams__memorized | memorized | memorized | partially_understood | 63 | false | 4 |
| group-anagrams__short | short | partially_understood | understood | 100 | false | 3 |
| longest-substring__strong | strong | understood | understood | 100 | true | 0 |
| longest-substring__memorized | memorized | memorized | partially_understood | 53 | false | 4 |
| longest-substring__short | short | partially_understood | understood | 100 | false | 2 |
| daily-temperatures__strong | strong | understood | understood | 100 | true | 0 |
| daily-temperatures__memorized | memorized | memorized | partially_understood | 65 | false | 5 |
| daily-temperatures__short | short | partially_understood | understood | 100 | false | 3 |
| number-of-islands__strong | strong | understood | understood | 100 | true | 0 |
| number-of-islands__memorized | memorized | memorized | partially_understood | 59 | false | 5 |
| number-of-islands__short | short | partially_understood | understood | 100 | false | 0 |
| coin-change__strong | strong | understood | understood | 100 | true | 0 |
| coin-change__memorized | memorized | memorized | partially_understood | 59 | false | 3 |
| coin-change__short | short | partially_understood | understood | 100 | false | 1 |

## Verdict consistency (3 cases x 5 fresh grades)

| Case | Style | Completed | Observed verdicts | Verdict consistent | Expected matches | Scores % |
| --- | --- | --- | --- | --- | --- | --- |
| longest-substring__strong | strong | 5/5 | understood, understood, understood, understood, understood | true | 5/5 | 100, 100, 100, 100, 100 |
| number-of-islands__memorized | memorized | 5/5 | partially_understood, partially_understood, partially_understood, partially_understood, partially_understood | true | 0/5 | 59, 59, 59, 59, 59 |
| coin-change__short | short | 5/5 | understood, understood, understood, understood, understood | true | 0/5 | 100, 100, 100, 100, 100 |

## Speed (milliseconds)

| Target | Measurement | N ok | Min | Median | Max | Mean | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Local HTTP | GET /health warm | 10/10 | 6.47 | 21.45 | 217.09 | 37.75 | 0 |
| Local HTTP | POST /grade warm (incl. Gemini) | 5/5 | 2774.72 | 2989.18 | 7321.56 | 3801.42 | 0 |
| Render HTTP | GET /health cold (first request) | 1/1 | 12473.12 | 12473.12 | 12473.12 | 12473.12 | 0 |
| Render HTTP | GET /health warm | 10/10 | 252.86 | 280.6 | 322.66 | 284.53 | 0 |
| Render HTTP | POST /interviews warm setup | 2/3 | 17444.85 | 25488.77 | 33532.68 | 25488.77 | 1 |
| Render HTTP | POST /answers warm setup total | 2/2 | 37120 | 46369.66 | 55619.32 | 46369.66 | 0 |
| Render HTTP | POST /grade warm (incl. Gemini) | 2/2 | 8013.33 | 9286.58 | 10559.83 | 9286.58 | 0 |

Recorded speed failures:

- Render HTTP / POST /interviews warm setup: status=503, error=n/a, responseBody={"error":"Unable to prepare the interview right now. Check the Gemini API key and try again."}, latencyMs=24522.01

## Gemini calls (logical)

- Logged local evaluation calls: **132** (131 ok, 1 failed before retry/abort).
- Local speed grade calls: **5**.
- Render speed calls inferred: **20** = 18 from completed HTTP steps (4 setup, 12 follow-up checks, 2 grades) + 2 inferred for failed session starts.
- Total observed/inferred logical Gemini calls: **157**.

> Logical Gemini calls. Local call-log entries cover plan generation, 15 accuracy interviews (follow-up checks + grades), and consistency grades. Internal SDK/client retry attempts are not separately observable. Local speed grades and Render speed calls are inferred from observed HTTP responses/steps; failed Render starts are inferred from the server error message (plan-preparation failure follows a successful submission check).

CSV rows appended to results.csv: 63.
