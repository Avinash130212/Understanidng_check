# Understanding Check

A React prototype for a DSA interview experience that focuses on whether a
learner understands their accepted solution.

## Current scope

The app accepts a problem statement or title, a chosen language, and an
accepted solution. Before starting the interview, the backend checks that the
code is syntactically valid and plausibly solves the problem. It then analyzes
the submitted approach, generates six approach-specific questions, asks one
contextual follow-up when an answer lacks reasoning, and grades the interview
into a verdict page with weighted scores and evidence quotes.

The prototype accepts C++, Python, Java, and JavaScript solutions. Provide a
complete problem statement when possible; a familiar problem title is accepted
but lacks important context such as constraints and examples.

## Run locally

```powershell
npm install
npm run dev
```

Open the local URL shown by Vite (usually `http://localhost:5173`).

## Backend interview engine

The Gemini-backed backend is in `backend/`. Before generating questions, a
preflight check rejects submissions whose code is not syntactically valid for
the chosen language or does not appear to solve the given problem. For valid
submissions it analyzes the submitted approach and generates a private,
approach-specific six-question plan. Every plan includes at least one code
question, one approach question, one edge-case question, and one constraint
twist; the remaining slots are chosen based on what is most revealing for that
code. Answer keys stay on the server and are never returned in the browser
question response.

```powershell
cd backend
npm install
npm test
npm run dev
```

Check `http://localhost:3001/api/v1/health`. Copy `.env.example` to `.env`
and set `GEMINI_API_KEY` before generating questions. Never put that key in the
frontend.

The backend uses the official `@google/genai` SDK (the same client as the
standalone `gemini-test.js` check) with structured JSON output. The default
model is `gemini-3.5-flash-lite`; check, plan, follow-up, and grading models
can be overridden in `backend/.env`. To verify the key and model quickly, run:

```powershell
npm run test:gemini
```

### Grading and verdict

After the sixth answer is submitted, the frontend calls
`POST /api/v1/interviews/:id/grade`. The grader scores the seven rubric
dimensions (0, 1, or 2) with an exact evidence quote for every score, then the
backend computes a weighted percentage over the assessed dimensions only.
The verdict is `Understood` at 75% or above, `Partially understood` at 50% or
above, otherwise `Likely memorized`; if no dimension can be assessed the
verdict is `Not enough evidence`. Each graded interview is appended to
`backend/data/grades.jsonl`. Transient Gemini failures (such as `503` high
demand or `429` rate limits) are retried automatically with exponential
backoff; if a call still fails, the UI keeps the answer and offers **Retry
answer** / **Retry grading**.

### Answer origin check

Before an answer is added to the grading transcript, a conservative
high-confidence check (`backend/src/answer-origin-check.js`) looks for answers
that appear AI-generated or copied. Only high-confidence flags act: the answer
is not recorded, the learner keeps their text and gets one retry per question
with a prompt to explain it in their own words. A repeated flag never changes a
rubric score; it is stored as `aiSuspected` metadata alongside the transcript
entry. Short, terse, or voice-dictated answers are not penalized. The check uses
`GEMINI_MODEL_ORIGIN` when set, and its threshold is
`thresholds.aiAnswerRetryConfidence` in `config/app-config.js`.

### Read six real Two Sum questions

After setting `backend/.env`, run this from the `backend` directory:

```powershell
npm run demo:two-sum-bruteforce
```

It sends the included accepted C++ brute-force Two Sum solution to Gemini and
prints only the problem summary, assumptions, and six browser-safe questions.
It intentionally does not print the private answer keys.

## Voice interaction (free, browser-native)

The interview page uses the browser Web Speech API — no API key or paid
service:

- Questions and follow-ups are read aloud automatically (with a **Read
  questions aloud** toggle and a **Replay question** button).
- **Speak answer** uses speech recognition to transcribe the learner's spoken
  answer into the answer box (interim text is shown while listening, final text
  is appended to the answer).
- **Hands-free** (opt-in per session, remembered in `sessionStorage`) starts
  the microphone automatically after each question finishes reading and
  auto-submits the spoken answer after about 3 seconds of silence. The answer
  box stays editable; typing or pressing **Stop listening** stops the
  microphone and hands control back to the learner.
- Starting the microphone stops any question audio, and submitting an answer
  stops both microphone and speech. If speech recognition ends on silence in
  normal (non-hands-free) mode, press **Speak answer** again to continue.
- Speech recognition is best supported in Chrome and Edge; when it is
  unavailable or microphone permission is denied, the learner can keep typing.
- Code symbols in generated questions are normalized into spoken words (for
  example `nums[i]` becomes "nums at index i" and `<=` becomes "less than or
  equal to") before synthesis.

Automated tests cover the speech normalization, microphone error messages,
transcript joining, stale speech callbacks, hands-free timings, and the browser
speech wrapper with mocked browser APIs (`npm test` from the project root).

## Build for production

```powershell
npm run build
```

## Deploy on Render

The repository deploys as a single Render **Web Service** with the Node runtime:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Health check path:** `/api/v1/health`
- **Environment variable:** `GEMINI_API_KEY` (plus optional `GEMINI_MODEL_*` overrides)

The root `postinstall` installs the backend dependencies, and `npm start` runs
the Express backend, which serves both the API and the built Vite app from
`dist/`, including the client-side `/interview` route.
