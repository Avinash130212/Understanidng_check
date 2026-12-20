# Understanding Check

A React prototype for a DSA interview experience that focuses on whether a
learner understands their accepted solution.

## Current scope

This is Version 0, Step 3: a code-review-inspired React prototype with a
separate interview page at `/interview` and generic mock questions. It does
not analyze pasted code yet; real code-specific questions arrive in Version 1
with the AI backend.

The prototype accepts C++, Python, Java, and JavaScript solutions. Provide a
complete problem statement when possible; a familiar problem title is accepted
but lacks important context such as constraints and examples.

## Run locally

```powershell
npm install
npm run dev
```

Open the local URL shown by Vite (usually `http://localhost:5173`).

## Backend question generation (Version 1, Step 2)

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
