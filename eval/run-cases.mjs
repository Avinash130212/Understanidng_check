import { readFile, appendFile, writeFile, access } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { submitAnswer } from "../backend/src/answer-service.js";
import { checkNeedsFollowUp } from "../backend/src/follow-up.js";
import { gradeInterview } from "../backend/src/grading.js";

const paceMs = Number(process.env.EVAL_PACE_MS || 5000);
const model = process.env.GEMINI_MODEL_GRADE || "gemini-3.5-flash-lite";
const frozenUrl = new URL("./frozen-plans.json", import.meta.url);
const answersUrl = new URL("./answers.json", import.meta.url);
const callLogUrl = new URL("./call-log.jsonl", import.meta.url);
const resultsUrl = new URL("./results.csv", import.meta.url);
const accuracyUrl = new URL("./accuracy-runs.json", import.meta.url);
const consistencyUrl = new URL("./consistency-runs.json", import.meta.url);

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

function csvRow(values) {
  return values.map(csvValue).join(",");
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function ensureResultsHeader() {
  if (!(await exists(resultsUrl))) {
    await writeFile(resultsUrl, csvHeader + "\n", "utf8");
  }
}

async function appendResult(fields) {
  await ensureResultsHeader();
  const row = {
    marked: "simulated",
    test_type: "",
    case_id: "",
    problem_id: "",
    style: "",
    target: "local-grader-module",
    run_index: "",
    phase: "warm",
    step: "",
    started_at_utc: "",
    latency_ms: "",
    status: "",
    http_status: "",
    error_type: "",
    error_message: "",
    expected_verdict: "",
    observed_verdict: "",
    verdict_match: "",
    score_percent: "",
    model,
    notes: "",
    ...fields,
  };
  const order = csvHeader.split(",");
  await appendFile(resultsUrl, csvRow(order.map((key) => row[key])) + "\n", "utf8");
}

let lastCallFinishedAt = 0;
async function pacedGeminiCall(meta, operation) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (lastCallFinishedAt) {
      const wait = paceMs - (Date.now() - lastCallFinishedAt);
      if (wait > 0) await sleep(wait);
    }
    const startedAt = new Date().toISOString();
    const t0 = performance.now();
    try {
      const result = await operation();
      lastCallFinishedAt = Date.now();
      await appendFile(callLogUrl, JSON.stringify({
        marked: "simulated",
        ...meta,
        attempt,
        startedAt,
        durationMs: Math.round((performance.now() - t0) * 100) / 100,
        ok: true,
      }) + "\n");
      return result;
    } catch (error) {
      lastCallFinishedAt = Date.now();
      const message = safeMessage(error);
      await appendFile(callLogUrl, JSON.stringify({
        marked: "simulated",
        ...meta,
        attempt,
        startedAt,
        durationMs: Math.round((performance.now() - t0) * 100) / 100,
        ok: false,
        error: message,
      }) + "\n");
      error.safeMessage = message;
      lastError = error;
      const transient = /503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED|rate.?limit|timed out|timeout|ECONNRESET|fetch failed|socket hang up/i.test(message);
      if (!transient || attempt === 3) throw error;
      const waitMs = attempt * 15000;
      console.log(`Transient failure on ${meta.phase} ${meta.caseId || meta.problemId} (${message.slice(0, 120)}); waiting ${waitMs / 1000}s before retry ${attempt + 1}`);
      await sleep(waitMs);
    }
  }
  throw lastError;
}

async function readJsonIfExists(url, fallback) {
  if (!(await exists(url))) return fallback;
  return JSON.parse(await readFile(url, "utf8"));
}

const args = process.argv.slice(2);
const phaseArg = args.find((arg) => arg.startsWith("--phase="))?.slice("--phase=".length) || "all";

const frozen = JSON.parse(await readFile(frozenUrl, "utf8"));
const answersFile = JSON.parse(await readFile(answersUrl, "utf8"));
const plansByProblem = new Map(frozen.map((entry) => [entry.problemId, entry]));
const cases = answersFile.cases;

if (cases.length !== 15) {
  throw new Error(`Expected 15 cases in answers.json, found ${cases.length}`);
}
for (const testCase of cases) {
  if (!testCase.expectedVerdict) throw new Error(`Missing expectedVerdict for ${testCase.caseId}`);
  if (!Array.isArray(testCase.answers) || testCase.answers.length !== 6) {
    throw new Error(`Expected 6 answer entries for ${testCase.caseId}`);
  }
}

const accuracyRuns = await readJsonIfExists(accuracyUrl, []);
const completedAccuracy = new Set(accuracyRuns.filter((run) => run.status === "ok").map((run) => run.caseId));

async function runAccuracyCase(testCase) {
  const frozenEntry = plansByProblem.get(testCase.problemId);
  if (!frozenEntry) throw new Error(`No frozen plan for ${testCase.problemId}`);

  const plan = frozenEntry.plan;
  const submission = {
    problem: frozenEntry.statement,
    language: frozenEntry.language,
    code: frozenEntry.code,
  };
  const session = {
    id: testCase.caseId,
    submission,
    analysis: null,
    plan,
    answers: [],
    currentQuestionIndex: 0,
  };
  const answersByQuestion = new Map(testCase.answers.map((entry) => [entry.questionId, entry]));
  const trace = [];

  const caseStart = new Date().toISOString();
  try {
    while (session.currentQuestionIndex < plan.interviewQuestions.length) {
      const question = plan.interviewQuestions[session.currentQuestionIndex];
      const answerEntry = answersByQuestion.get(question.id);
      if (!answerEntry || typeof answerEntry.answer !== "string" || !answerEntry.answer.trim()) {
        throw new Error(`Missing main answer for ${testCase.caseId}/${question.id}`);
      }

      const result = await pacedGeminiCall(
        { phase: "follow-up-check", caseId: testCase.caseId, problemId: testCase.problemId, style: testCase.style, questionId: question.id },
        () => submitAnswer(session, answerEntry.answer, (input) => checkNeedsFollowUp(input)),
      );

      const traceEntry = {
        questionId: question.id,
        questionType: question.type,
        questionText: question.text,
        answer: answerEntry.answer,
        followUpAsked: false,
        followUpText: "",
        followUpAnswer: null,
        aiSuspected: Boolean(session.answers.at(-1)?.aiSuspected),
      };

      if (result.followUp) {
        traceEntry.followUpAsked = true;
        traceEntry.followUpText = result.followUp;
        if (typeof answerEntry.followUpAnswer !== "string" || !answerEntry.followUpAnswer.trim()) {
          throw new Error(`Missing follow-up answer for ${testCase.caseId}/${question.id}`);
        }
        const followUpResult = await submitAnswer(
          session,
          answerEntry.followUpAnswer,
          (input) => checkNeedsFollowUp(input),
        );
        if (followUpResult.retry) throw new Error(`Unexpected retry result in follow-up for ${testCase.caseId}/${question.id}`);
        traceEntry.followUpAnswer = answerEntry.followUpAnswer;
      }
      trace.push(traceEntry);
      if (result.followUp) {
        // Follow-up answer was submitted above; trace entry already captured it.
      }
      if (session.currentQuestionIndex === plan.interviewQuestions.length) break;
    }

    if (session.currentQuestionIndex < plan.interviewQuestions.length) {
      throw new Error(`Interview did not finish for ${testCase.caseId}`);
    }
    if (session.answers.length !== 6) {
      throw new Error(`Expected 6 transcript entries for ${testCase.caseId}, found ${session.answers.length}`);
    }

    const gradeStartedAt = new Date().toISOString();
    const grade = await pacedGeminiCall(
      { phase: "grade", caseId: testCase.caseId, problemId: testCase.problemId, style: testCase.style },
      () => gradeInterview({
        problem: submission.problem,
        code: submission.code,
        questions: plan.interviewQuestions,
        transcript: session.answers,
      }),
    );

    const run = {
      marked: "simulated",
      caseId: testCase.caseId,
      problemId: testCase.problemId,
      style: testCase.style,
      expectedVerdict: testCase.expectedVerdict,
      observedVerdict: grade.verdict,
      observedVerdictLabel: grade.verdictLabel,
      verdictMatch: grade.verdict === testCase.expectedVerdict,
      scorePercent: grade.scorePercent,
      weightedScore: grade.weightedScore,
      maxWeightedScore: grade.maxWeightedScore,
      assessedWeight: grade.assessedWeight,
      dimensions: grade.dimensions,
      transcript: session.answers,
      trace,
      startedAt: caseStart,
      gradedAt: gradeStartedAt,
      status: "ok",
      error: null,
    };
    accuracyRuns.push(run);
    await writeFile(accuracyUrl, JSON.stringify(accuracyRuns, null, 2), "utf8");
    await appendResult({
      test_type: "accuracy",
      case_id: testCase.caseId,
      problem_id: testCase.problemId,
      style: testCase.style,
      target: "local-grader-module",
      started_at_utc: gradeStartedAt,
      latency_ms: "",
      status: "ok",
      expected_verdict: testCase.expectedVerdict,
      observed_verdict: grade.verdict,
      verdict_match: grade.verdict === testCase.expectedVerdict,
      score_percent: grade.scorePercent,
      notes: `followUpsAsked=${trace.filter((entry) => entry.followUpAsked).length}`,
    });
    completedAccuracy.add(testCase.caseId);
    console.log(`ACCURACY ${testCase.caseId}: expected=${testCase.expectedVerdict} observed=${grade.verdict} score=${grade.scorePercent}% match=${grade.verdict === testCase.expectedVerdict}`);
    return run;
  } catch (error) {
    const message = safeMessage(error);
    const failedRun = {
      marked: "simulated",
      caseId: testCase.caseId,
      problemId: testCase.problemId,
      style: testCase.style,
      expectedVerdict: testCase.expectedVerdict,
      observedVerdict: null,
      verdictMatch: null,
      scorePercent: null,
      transcript: session.answers,
      trace,
      startedAt: caseStart,
      status: "error",
      error: message,
    };
    accuracyRuns.push(failedRun);
    await writeFile(accuracyUrl, JSON.stringify(accuracyRuns, null, 2), "utf8");
    await appendResult({
      test_type: "accuracy",
      case_id: testCase.caseId,
      problem_id: testCase.problemId,
      style: testCase.style,
      target: "local-grader-module",
      started_at_utc: caseStart,
      status: "error",
      error_type: "evaluation-error",
      error_message: message,
      expected_verdict: testCase.expectedVerdict,
    });
    console.log(`ACCURACY ERROR ${testCase.caseId}: ${message}`);
    return failedRun;
  }
}

async function runConsistency() {
  const choices = [
    { caseId: "longest-substring__strong", style: "strong" },
    { caseId: "number-of-islands__memorized", style: "memorized" },
    { caseId: "coin-change__short", style: "short" },
  ];
  const existingRuns = await readJsonIfExists(consistencyUrl, []);
  const consistencyRuns = existingRuns;
  for (const choice of choices) {
    const caseRun = accuracyRuns.find((run) => run.caseId === choice.caseId && run.status === "ok");
    const testCase = cases.find((item) => item.caseId === choice.caseId);
    if (!caseRun || !testCase) {
      console.log(`CONSISTENCY SKIP ${choice.caseId}: no successful accuracy run to reuse`);
      continue;
    }
    const frozenEntry = plansByProblem.get(testCase.problemId);
    const plan = frozenEntry.plan;
    const submission = {
      problem: frozenEntry.statement,
      language: frozenEntry.language,
      code: frozenEntry.code,
    };
    for (let runIndex = 1; runIndex <= 5; runIndex += 1) {
      const already = consistencyRuns.find((run) => run.caseId === choice.caseId && run.runIndex === runIndex && run.status === "ok");
      if (already) {
        console.log(`CONSISTENCY SKIP ${choice.caseId} run ${runIndex}: already recorded`);
        continue;
      }
      const startedAt = new Date().toISOString();
      try {
        const grade = await pacedGeminiCall(
          { phase: "consistency-grade", caseId: choice.caseId, problemId: testCase.problemId, style: choice.style, runIndex },
          () => gradeInterview({
            problem: submission.problem,
            code: submission.code,
            questions: plan.interviewQuestions,
            transcript: caseRun.transcript,
          }),
        );
        const run = {
          marked: "simulated",
          caseId: choice.caseId,
          problemId: testCase.problemId,
          style: choice.style,
          runIndex,
          expectedVerdict: testCase.expectedVerdict,
          observedVerdict: grade.verdict,
          observedVerdictLabel: grade.verdictLabel,
          verdictMatch: grade.verdict === testCase.expectedVerdict,
          scorePercent: grade.scorePercent,
          weightedScore: grade.weightedScore,
          maxWeightedScore: grade.maxWeightedScore,
          assessedWeight: grade.assessedWeight,
          dimensions: grade.dimensions,
          startedAt,
          status: "ok",
          error: null,
        };
        consistencyRuns.push(run);
        await writeFile(consistencyUrl, JSON.stringify(consistencyRuns, null, 2), "utf8");
        await appendResult({
          test_type: "consistency",
          case_id: choice.caseId,
          problem_id: testCase.problemId,
          style: choice.style,
          target: "local-grader-module",
          run_index: runIndex,
          started_at_utc: startedAt,
          status: "ok",
          expected_verdict: testCase.expectedVerdict,
          observed_verdict: grade.verdict,
          verdict_match: grade.verdict === testCase.expectedVerdict,
          score_percent: grade.scorePercent,
          notes: "identical frozen question plan and transcript reused across runs",
        });
        console.log(`CONSISTENCY ${choice.caseId} run ${runIndex}: expected=${testCase.expectedVerdict} observed=${grade.verdict} score=${grade.scorePercent}%`);
      } catch (error) {
        const message = safeMessage(error);
        consistencyRuns.push({
          marked: "simulated",
          caseId: choice.caseId,
          problemId: testCase.problemId,
          style: choice.style,
          runIndex,
          expectedVerdict: testCase.expectedVerdict,
          observedVerdict: null,
          verdictMatch: null,
          scorePercent: null,
          startedAt,
          status: "error",
          error: message,
        });
        await writeFile(consistencyUrl, JSON.stringify(consistencyRuns, null, 2), "utf8");
        await appendResult({
          test_type: "consistency",
          case_id: choice.caseId,
          problem_id: testCase.problemId,
          style: choice.style,
          target: "local-grader-module",
          run_index: runIndex,
          started_at_utc: startedAt,
          status: "error",
          error_type: "evaluation-error",
          error_message: message,
          expected_verdict: testCase.expectedVerdict,
        });
        console.log(`CONSISTENCY ERROR ${choice.caseId} run ${runIndex}: ${message}`);
      }
    }
  }
}

await ensureResultsHeader();

if (phaseArg === "accuracy" || phaseArg === "all") {
  for (const testCase of cases) {
    if (completedAccuracy.has(testCase.caseId)) {
      console.log(`ACCURACY SKIP ${testCase.caseId}: already recorded`);
      continue;
    }
    await runAccuracyCase(testCase);
  }
}

if (phaseArg === "consistency" || phaseArg === "all") {
  await runConsistency();
}

console.log("Run-cases phase complete:", phaseArg);
