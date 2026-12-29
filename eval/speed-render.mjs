import { readFile, writeFile, appendFile, access } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { problems } from "./problems.mjs";

const base = "https://understanidng-check.onrender.com";
const paceMs = Number(process.env.EVAL_PACE_MS || 5000);
const model = process.env.GEMINI_MODEL_GRADE || "gemini-3.5-flash-lite";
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
    target: "render-http",
    phase: "warm",
    status: "ok",
    model,
    ...fields,
  };
  const order = csvHeader.split(",");
  await appendFile(new URL("./results.csv", import.meta.url), order.map((key) => csvValue(row[key])).join(",") + "\n", "utf8");
}

async function timedRequest(url, options, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  let response = null;
  let bodyText = "";
  let error = null;
  try {
    response = await fetch(url, { ...options, signal: controller.signal });
    bodyText = await response.text();
  } catch (fetchError) {
    error = controller.signal.aborted
      ? `request timed out after ${timeoutMs / 1000}s`
      : safeMessage(fetchError);
  } finally {
    clearTimeout(timeout);
  }
  const latencyMs = Math.round((performance.now() - t0) * 100) / 100;
  return {
    startedAt,
    latencyMs,
    status: response?.status ?? null,
    ok: Boolean(response?.ok),
    bodyText,
    error,
  };
}

const records = [];

// 1. Cold start measurement: first request after an idle period. No warmup calls are made before this.
const cold = await timedRequest(`${base}/api/v1/health`, { method: "GET" }, 120000);
records.push({ endpoint: "GET /api/v1/health", phase: "cold", runIndex: 1, ...cold });
await appendResult({
  case_id: "",
  problem_id: "",
  style: "",
  run_index: 1,
  phase: "cold",
  step: "health",
  started_at_utc: cold.startedAt,
  latency_ms: cold.latencyMs,
  status: cold.ok ? "ok" : "error",
  http_status: cold.status,
  error_type: cold.error ? "request-error" : (cold.ok ? "" : "http-status"),
  error_message: cold.error || (cold.ok ? "" : cold.bodyText.slice(0, 500)),
  notes: "first request after Render idle period; cold start measured separately",
});
console.log(`RENDER COLD health: ${cold.latencyMs} ms status=${cold.status} error=${cold.error || ""}`);

// 2. Warm health baseline.
for (let i = 1; i <= 10; i += 1) {
  const result = await timedRequest(`${base}/api/v1/health`, { method: "GET" }, 30000);
  records.push({ endpoint: "GET /api/v1/health", phase: "warm", runIndex: i, ...result });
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
    error_type: result.error ? "request-error" : (result.ok ? "" : "http-status"),
    error_message: result.error || (result.ok ? "" : result.bodyText.slice(0, 500)),
    notes: "warm health baseline after cold start",
  });
  await sleep(150);
}

// 3. Warm grading probe: 3 fresh sessions through the real Render API using the first problem.
const probeProblem = problems[0];
const probeMainAnswer = "The algorithm loops through the input elements and updates the data structure with each element, so the final result reflects all elements that were processed.";
const probeFollowUpAnswer = "Because each iteration checks the current element and updates the stored state, the earlier work is reused when the final answer is built.";

for (let sample = 1; sample <= 3; sample += 1) {
  await sleep(paceMs);
  const startResult = await timedRequest(
    `${base}/api/v1/interviews`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        problem: probeProblem.statement,
        language: probeProblem.language,
        code: probeProblem.code,
      }),
    },
    120000,
  );
  let startBody = null;
  try { startBody = JSON.parse(startResult.bodyText); } catch { /* error body */ }
  records.push({ endpoint: "POST /api/v1/interviews", phase: "warm", sample, ...startResult, response: startBody });
  await appendResult({
    case_id: "",
    problem_id: probeProblem.id,
    style: "speed-probe",
    run_index: sample,
    phase: "warm",
    step: "start",
    started_at_utc: startResult.startedAt,
    latency_ms: startResult.latencyMs,
    status: startResult.ok ? "ok" : "error",
    http_status: startResult.status,
    error_type: startResult.error ? "request-error" : (startResult.ok ? "" : "http-status"),
    error_message: startResult.error || (startResult.ok ? "" : startResult.bodyText.slice(0, 500)),
    notes: "speed probe session start (submission check + plan); probe answers are synthetic and not accuracy cases",
  });
  if (!startResult.ok || !startBody?.sessionId) {
    console.log(`RENDER SPEED sample ${sample}: start failed status=${startResult.status}`);
    continue;
  }

  const sessionId = startBody.sessionId;
  const totalQuestions = startBody.totalQuestions || 6;
  let mainAnswers = 0;
  let awaitingFollowUp = false;
  let done = false;
  let guard = 0;
  let answersTotalLatency = 0;
  let answersError = null;
  const answersStartedAt = new Date().toISOString();

  while (!done && guard < 30) {
    guard += 1;
    await sleep(paceMs);
    const activeAnswer = awaitingFollowUp ? probeFollowUpAnswer : probeMainAnswer;
    const answerResult = await timedRequest(
      `${base}/api/v1/interviews/${sessionId}/answers`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: activeAnswer }),
      },
      120000,
    );
    answersTotalLatency += answerResult.latencyMs;
    let body = null;
    try { body = JSON.parse(answerResult.bodyText); } catch { /* error body */ }
    if (!answerResult.ok) {
      answersError = answerResult.error || `HTTP ${answerResult.status}: ${answerResult.bodyText.slice(0, 300)}`;
      break;
    }
    if (body?.retry) {
      // Resend the same answer; the app allows one retry per question and then records metadata only.
      continue;
    }
    if (body?.followUp) {
      awaitingFollowUp = true;
      continue;
    }
    if (body?.next) {
      awaitingFollowUp = false;
      mainAnswers += 1;
      continue;
    }
    if (body?.done) {
      mainAnswers += 1;
      done = true;
      break;
    }
    answersError = `Unexpected answer response: ${JSON.stringify(body)}`;
    break;
  }

  records.push({
    endpoint: "POST /api/v1/interviews/:id/answers",
    phase: "warm",
    sample,
    startedAt: answersStartedAt,
    latencyMs: Math.round(answersTotalLatency * 100) / 100,
    ok: !answersError && done,
    status: answersError ? null : 200,
    error: answersError,
    mainAnswers,
    totalQuestions,
  });
  await appendResult({
    case_id: "",
    problem_id: probeProblem.id,
    style: "speed-probe",
    run_index: sample,
    phase: "warm",
    step: "answers-total",
    started_at_utc: answersStartedAt,
    latency_ms: Math.round(answersTotalLatency * 100) / 100,
    status: !answersError && done ? "ok" : "error",
    http_status: answersError ? "" : 200,
    error_type: answersError ? "setup-error" : "",
    error_message: answersError || "",
    notes: `answers until done; mainAnswers=${mainAnswers}/${totalQuestions}`,
  });

  if (answersError || !done) {
    console.log(`RENDER SPEED sample ${sample}: answer setup failed: ${answersError || "not done"}`);
    continue;
  }

  await sleep(paceMs);
  const gradeResult = await timedRequest(
    `${base}/api/v1/interviews/${sessionId}/grade`,
    { method: "POST" },
    120000,
  );
  let gradeBody = null;
  try { gradeBody = JSON.parse(gradeResult.bodyText); } catch { /* error body */ }
  records.push({ endpoint: "POST /api/v1/interviews/:id/grade", phase: "warm", sample, ...gradeResult, grade: gradeBody ? { verdict: gradeBody.verdict, scorePercent: gradeBody.scorePercent } : null });
  await appendResult({
    case_id: "",
    problem_id: probeProblem.id,
    style: "speed-probe",
    run_index: sample,
    phase: "warm",
    step: "grade",
    started_at_utc: gradeResult.startedAt,
    latency_ms: gradeResult.latencyMs,
    status: gradeResult.ok ? "ok" : "error",
    http_status: gradeResult.status,
    error_type: gradeResult.error ? "request-error" : (gradeResult.ok ? "" : "http-status"),
    error_message: gradeResult.error || (gradeResult.ok ? "" : gradeResult.bodyText.slice(0, 500)),
    observed_verdict: gradeBody?.verdict || "",
    score_percent: gradeBody?.scorePercent ?? "",
    notes: "Render POST /grade on fresh warm session; probe answers synthetic; excludes session setup",
  });
  console.log(`RENDER SPEED sample ${sample} grade: ${gradeResult.latencyMs} ms status=${gradeResult.status}`);
}

await writeFile(new URL("./speed-render.json", import.meta.url), JSON.stringify({
  marked: "simulated",
  target: "render-http",
  baseUrl: base,
  model,
  measuredAt: new Date().toISOString(),
  probeProblemId: probeProblem.id,
  records,
}, null, 2), "utf8");
console.log("Render speed measurements saved to eval/speed-render.json");
