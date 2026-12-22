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
`backend/data/grades.jsonl`.

### Read six real Two Sum questions

After setting `backend/.env`, run this from the `backend` directory:

```powershell
npm run demo:two-sum-bruteforce
```

It sends the included accepted C++ brute-force Two Sum solution to Gemini and
prints only the problem summary, assumptions, and six browser-safe questions.
It intentionally does not print the private answer keys.

## Build for production

```powershell
npm run build
```
