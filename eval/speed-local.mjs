import { readFile, writeFile, appendFile, access } from "node:fs/promises";
import { performance } from "node:perf_hooks";

const paceMs = Number(process.env.EVAL_PACE_MS || 5000);
const model = process.env.GEMINI_MODEL_GRADE || "gemini-3.5-flash-lite";
const port = process.env.EVAL_LOCAL_PORT || "3105";
const base = `http://localhost:${port}`;
const csvHeader = "marked,test_type,case_id,problem_id,style,target,run_index,phase,step,started_at_utc,latency_ms,status,http_status,error_type,error_message,expected_verdict,observed_verdict,verdict_match,score_percent,model,notes";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function safeMessage(error) {
  const message = error instanceof Error ? error.message : String(error);
  const key = process.env.GEMINI_API_KEY;
  return key ? message.split(key).join("[redacted]") : message;
}

function csvValue(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

async function ensureResultsHeader() {
  try {
    await access(new URL("./results.csv", import.meta.url));
  } catch {
    await writeFile(new URL("./results.csv", import.meta.url), csvHeader + "\n", "utf8");
  }
}

async function appendResult(fields) {
  await ensureResultsHeader();
  const row = {
    marked: "simulated",
    test_type: "speed",
    target: "local-http",
    phase: "warm",
    status: "ok",
    model,
    ...fields,
  };
  const order = csvHeader.split(",");
  await appendFile(new URL("./results.csv", import.meta.url), order.map((key) => csvValue(row[key])).join(",") + "\n", "utf8");
}

const frozen = JSON.parse(await readFile(new URL("./frozen-plans.json", import.meta.url), "utf8"));
const accuracyRuns = JSON.parse(await readFile(new URL("./accuracy-runs.json", import.meta.url), "utf8"));
const speedCaseId = "longest-substring__strong";
const speedCase = accuracyRuns.find((run) => run.caseId === speedCaseId && run.status === "ok");
if (!speedCase) throw new Error(`Missing accuracy transcript for ${speedCaseId}`);
const frozenEntry = frozen.find((entry) => entry.problemId === speedCase.problemId);
if (!frozenEntry) throw new Error(`Missing frozen plan for ${speedCase.problemId}`);

process.env.PORT = port;
const { server } = await import("../backend/src/server.js");
const { saveSession } = await import("../backend/src/session-store.js");
if (!server.listening) {
  await new Promise((resolve) => server.once("listening", resolve));
}

const records = [];

async function timedFetch(url, options) {
  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  let response;
  let bodyText = "";
  let error = null;
  try {
    response = await fetch(url, options);
    bodyText = await response.text();
  } catch (fetchError) {
    error = fetchError;
  }
  const latencyMs = Math.round((performance.now() - t0) * 100) / 100;
  return {
    startedAt,
    latencyMs,
    status: response?.status ?? null,
    ok: Boolean(response?.ok),
    bodyText,
    error: error ? safeMessage(error) : null,
  };
}

// Warm GET /api/v1/health samples (no Gemini calls).
for (let i = 1; i <= 10; i += 1) {
  const result = await timedFetch(`${base}/api/v1/health`, { method: "GET" });
  const record = {
    endpoint: "GET /api/v1/health",
    runIndex: i,
    phase: "warm",
    ...result,
  };
  records.push(record);
  await appendResult({
    case_id: "",
    problem_id: "",
    style: "",
    run_index: i,
    phase: "warm",
    step: "health",
    started_at_utc: result.startedAt,
    latency_ms: result.latencyMs,
    status: result.ok ? "ok" : "error",
    http_status: result.status,
    error_type: result.error ? "http-error" : "",
    error_message: result.error || (result.ok ? "" : result.bodyText.slice(0, 500)),
    notes: "local HTTP health baseline",
  });
  await sleep(50);
}

// Warm POST /api/v1/interviews/:id/grade samples using fresh seeded completed sessions.
for (let i = 1; i <= 5; i += 1) {
  await sleep(paceMs);
  const sessionId = `speed-local-${i}`;
  const session = {
    id: sessionId,
    submission: {
      problem: frozenEntry.statement,
      language: frozenEntry.language,
      code: frozenEntry.code,
    },
    analysis: null,
    plan: frozenEntry.plan,
    answers: speedCase.transcript,
    currentQuestionIndex: frozenEntry.plan.interviewQuestions.length,
  };
  saveSession(session);
  const result = await timedFetch(`${base}/api/v1/interviews/${sessionId}/grade`, { method: "POST" });
  let grade = null;
  try { grade = JSON.parse(result.bodyText); } catch { /* body may be an error */ }
  const record = {
    endpoint: "POST /api/v1/interviews/:id/grade",
    runIndex: i,
    phase: "warm",
    ...result,
    grade: grade ? { verdict: grade.verdict, scorePercent: grade.scorePercent } : null,
  };
  records.push(record);
  await appendResult({
    case_id: speedCaseId,
    problem_id: speedCase.problemId,
    style: speedCase.style,
    run_index: i,
    phase: "warm",
    step: "grade",
    started_at_utc: result.startedAt,
    latency_ms: result.latencyMs,
    status: result.ok ? "ok" : "error",
    http_status: result.status,
    error_type: result.error ? "http-error" : (result.ok ? "" : "http-status"),
    error_message: result.error || (result.ok ? "" : result.bodyText.slice(0, 500)),
    expected_verdict: speedCase.expectedVerdict,
    observed_verdict: grade?.verdict || "",
    verdict_match: grade ? grade.verdict === speedCase.expectedVerdict : "",
    score_percent: grade?.scorePercent ?? "",
    notes: "local HTTP /grade with seeded completed session; frozen accuracy case transcript; includes server + Gemini call",
  });
  console.log(`LOCAL SPEED grade sample ${i}: ${result.latencyMs} ms status=${result.status}`);
}

await writeFile(new URL("./speed-local.json", import.meta.url), JSON.stringify({
  marked: "simulated",
  target: "local-http",
  model,
  measuredAt: new Date().toISOString(),
  speedCaseId,
  records,
}, null, 2), "utf8");

server.close();
console.log("Local speed measurements saved to eval/speed-local.json");
