import { appendFile, readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { analyzeSubmission } from "../../backend/src/submission-check.js";
import { generateInterviewPlan, toPublicQuestion } from "../../backend/src/interview-plan.js";
import { validateInterviewStart } from "../../backend/src/validation.js";
import { problems } from "./problems.mjs";

const paceMs = Number(process.env.EVAL_PACE_MS || 5000);
const logUrl = new URL("./call-log.jsonl", import.meta.url);
const outUrl = new URL("./frozen-plans.json", import.meta.url);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function safeMessage(error) {
  const message = error instanceof Error ? error.message : String(error);
  const key = process.env.GEMINI_API_KEY;
  return key ? message.split(key).join("[redacted]") : message;
}

async function loggedCall(phase, problemId, operation) {
  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  try {
    const result = await operation();
    await appendFile(logUrl, JSON.stringify({
      marked: "simulated",
      phase,
      problemId,
      startedAt,
      durationMs: Math.round((performance.now() - t0) * 100) / 100,
      ok: true,
    }) + "\n");
    return result;
  } catch (error) {
    const durationMs = Math.round((performance.now() - t0) * 100) / 100;
    await appendFile(logUrl, JSON.stringify({
      marked: "simulated",
      phase,
      problemId,
      startedAt,
      durationMs,
      ok: false,
      error: safeMessage(error),
    }) + "\n");
    throw error;
  }
}

let frozen = [];
try {
  frozen = JSON.parse(await readFile(outUrl, "utf8"));
} catch {
  frozen = [];
}
const existingIds = new Set(frozen.map((entry) => entry.problemId));
let firstCall = true;
async function waitBetweenCalls() {
  if (!firstCall) await sleep(paceMs);
  firstCall = false;
}

async function withDemandRetry(label, operation) {
  let lastError;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const message = safeMessage(error);
      const retryable = /503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED|rate.?limit|timed out|timeout/i.test(message);
      if (!retryable || attempt === 5) throw error;
      const waitMs = attempt * 15000;
      console.log(`${label} attempt ${attempt} failed transiently (${message.slice(0, 120)}); waiting ${waitMs / 1000}s`);
      await sleep(waitMs);
    }
  }
  throw lastError;
}

for (const problem of problems) {
  if (existingIds.has(problem.id)) {
    console.log(`Skipping ${problem.id}: fixed plan already saved`);
    continue;
  }
  const validation = validateInterviewStart({
    problem: problem.statement,
    language: problem.language,
    code: problem.code,
  });
  if (!validation.ok) {
    throw new Error(`Invalid problem ${problem.id}: ${validation.error}`);
  }

  await waitBetweenCalls();
  const check = await withDemandRetry(`submission-check ${problem.id}`, () =>
    loggedCall("submission-check", problem.id, () => analyzeSubmission(validation.value)));
  if (!check.ok) {
    throw new Error(`Submission check rejected ${problem.id}: ${check.code}: ${check.message}`);
  }

  await waitBetweenCalls();
  const plan = await withDemandRetry(`plan-generation ${problem.id}`, () =>
    loggedCall("plan-generation", problem.id, () => generateInterviewPlan(validation.value, check.analysis)));

  frozen.push({
    marked: "simulated",
    problemId: problem.id,
    title: problem.title,
    topic: problem.topic,
    language: problem.language,
    statement: problem.statement,
    code: problem.code,
    generatedAt: new Date().toISOString(),
    plan,
  });

  await writeFile(outUrl, JSON.stringify(frozen, null, 2), "utf8");
  console.log(`Generated fixed plan for ${problem.id}`);
  for (const question of plan.interviewQuestions) {
    console.log(JSON.stringify({ problemId: problem.id, ...toPublicQuestion(question) }));
  }
}

console.log(`Saved ${frozen.length} frozen plans to eval/round2/frozen-plans.json`);
