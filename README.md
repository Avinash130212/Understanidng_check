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

## Backend foundation (Version 1, Step 1)

The Gemini-backed interview backend is in `backend/`. It currently validates
submissions and exposes a health check; it does not call Gemini until the next
step.

```powershell
cd backend
npm install
npm test
npm run dev
```

Check `http://localhost:3001/api/v1/health`. Copy `.env.example` to `.env`
only when the Gemini request step asks for an API key. Never put that key in the
frontend.

## Build for production

```powershell
npm run build
```
