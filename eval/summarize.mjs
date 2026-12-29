import { readFile, writeFile, access } from "node:fs/promises";
import { createHash } from "node:crypto";

const root = new URL("./", import.meta.url);
const exists = async (name) => {
  try {
    await access(new URL(name, root));
    return true;
  } catch {
    return false;
  }
};
const readJson = async (name, fallback) =>
  (await exists(name)) ? JSON.parse(await readFile(new URL(name, root), "utf8")) : fallback;
const readText = async (name, fallback = "") =>
  (await exists(name)) ? readFile(new URL(name, root), "utf8") : fallback;

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
function stats(values) {
  if (!values.length) return { count: 0, min: null, median: null, max: null, mean: null };
  const round = (value) => Math.round(value * 100) / 100;
  return {
    count: values.length,
    min: round(Math.min(...values)),
    median: round(median(values)),
    max: round(Math.max(...values)),
    mean: round(values.reduce((sum, value) => sum + value, 0) / values.length),
  };
}

const precommit = await readJson("precommit.json", null);
const solutionTests = await readJson("solution-tests.json", null);
const frozen = await readJson("frozen-plans.json", []);
const answersFile = await readJson("answers.json", { cases: [] });
const accuracyEntries = await readJson("accuracy-runs.json", []);
const consistencyEntries = await readJson("consistency-runs.json", []);
const speedLocal = await readJson("speed-local.json", null);
const speedRender = await readJson("speed-render.json", null);
const callLogLines = (await readText("call-log.jsonl"))
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line));
const csvText = await readText("results.csv");
const csvRowCount = csvText ? Math.max(0, csvText.split(/\r?\n/).filter(Boolean).length - 1) : 0;

const expectedByCase = new Map(answersFile.cases.map((item) => [item.caseId, item.expectedVerdict]));

// Final accuracy result: latest successful entry per case; count errors separately.
const accuracyFinal = [];
const accuracyErrors = [];
for (const item of answersFile.cases) {
  const okRuns = accuracyEntries.filter((entry) => entry.caseId === item.caseId && entry.status === "ok");
  const errors = accuracyEntries.filter((entry) => entry.caseId === item.caseId && entry.status !== "ok");
  accuracyErrors.push(...errors);
  if (okRuns.length) accuracyFinal.push(okRuns[okRuns.length - 1]);
}

const accuracy = {
  totalCases: answersFile.cases.length,
  completedCases: accuracyFinal.length,
  errorAttempts: accuracyErrors.length,
  totalFollowUpsAsked: accuracyFinal.reduce(
    (sum, run) => sum + (Array.isArray(run.trace) ? run.trace.filter((entry) => entry.followUpAsked).length : 0),
    0,
  ),
  matches: accuracyFinal.filter((run) => run.verdictMatch === true).length,
  mismatches: accuracyFinal
    .filter((run) => run.verdictMatch !== true)
    .map((run) => ({
      caseId: run.caseId,
      style: run.style,
      expectedVerdict: run.expectedVerdict,
      observedVerdict: run.observedVerdict,
      scorePercent: run.scorePercent,
    })),
  byStyle: {},
  cases: accuracyFinal.map((run) => ({
    caseId: run.caseId,
    problemId: run.problemId,
    style: run.style,
    expectedVerdict: run.expectedVerdict,
    observedVerdict: run.observedVerdict,
    observedVerdictLabel: run.observedVerdictLabel,
    verdictMatch: run.verdictMatch,
    scorePercent: run.scorePercent,
    followUpsAsked: Array.isArray(run.trace) ? run.trace.filter((entry) => entry.followUpAsked).length : null,
  })),
};
for (const style of ["strong", "memorized", "short"]) {
  const runs = accuracyFinal.filter((run) => run.style === style);
  accuracy.byStyle[style] = {
    count: runs.length,
    matches: runs.filter((run) => run.verdictMatch === true).length,
    scores: runs.map((run) => ({ caseId: run.caseId, scorePercent: run.scorePercent, observedVerdict: run.observedVerdict })),
  };
}

// Consistency: final successful result per caseId+runIndex.
const consistencyChoices = [...new Set(consistencyEntries.map((entry) => entry.caseId))];
const consistency = { cases: [], totalRuns: 0, totalErrors: consistencyErrorsCount() };
function consistencyErrorsCount() {
  return consistencyEntries.filter((entry) => entry.status !== "ok").length;
}
for (const caseId of consistencyChoices) {
  const okRuns = [];
  for (let runIndex = 1; runIndex <= 5; runIndex += 1) {
    const found = consistencyEntries.filter(
      (entry) => entry.caseId === caseId && entry.runIndex === runIndex && entry.status === "ok",
    );
    if (found.length) okRuns.push(found[found.length - 1]);
  }
  const expected = expectedByCase.get(caseId);
  const verdictCounts = {};
  for (const run of okRuns) verdictCounts[run.observedVerdict] = (verdictCounts[run.observedVerdict] || 0) + 1;
  consistency.cases.push({
    caseId,
    style: okRuns[0]?.style ?? consistencyEntries.find((entry) => entry.caseId === caseId)?.style ?? null,
    expectedVerdict: expected,
    completedRuns: okRuns.length,
    observedVerdicts: okRuns.map((run) => run.observedVerdict),
    verdictCounts,
    verdictConsistent: Object.keys(verdictCounts).length === 1,
    expectedMatchCount: okRuns.filter((run) => run.verdictMatch === true).length,
    scorePercents: okRuns.map((run) => run.scorePercent),
    scoreStats: stats(okRuns.map((run) => run.scorePercent)),
  });
  consistency.totalRuns += okRuns.length;
}

// Speed summaries.
function speedRecords(records, endpoint, phase, step) {
  return (records || []).filter((record) =>
    record.endpoint === endpoint && record.phase === phase && (!step || record.step === step));
}
const localRecords = speedLocal?.records || [];
const localHealth = localRecords.filter((record) => record.endpoint === "GET /api/v1/health");
const localGrade = localRecords.filter((record) => record.endpoint === "POST /api/v1/interviews/:id/grade");

const renderRecords = speedRender?.records || [];
const renderColdHealth = renderRecords.filter((record) => record.endpoint === "GET /api/v1/health" && record.phase === "cold");
const renderWarmHealth = renderRecords.filter((record) => record.endpoint === "GET /api/v1/health" && record.phase === "warm");
const renderStarts = renderRecords.filter((record) => record.endpoint === "POST /api/v1/interviews");
const renderAnswers = renderRecords.filter((record) => record.endpoint === "POST /api/v1/interviews/:id/answers");
const renderGrades = renderRecords.filter((record) => record.endpoint === "POST /api/v1/interviews/:id/grade");

function latencySummary(records) {
  const ok = records.filter((record) => record.ok === true || record.status === 200 || record.status === 201);
  const failed = records.filter((record) => !(record.ok === true || record.status === 200 || record.status === 201));
  return {
    attempts: records.length,
    successes: ok.length,
    failures: failed.length,
    latencyMs: stats(ok.map((record) => record.latencyMs)),
    failuresDetail: failed.map((record) => ({
      status: record.status ?? null,
      error: record.error || null,
      responseBody: typeof record.bodyText === "string" ? record.bodyText.slice(0, 300) : null,
      latencyMs: record.latencyMs,
    })),
  };
}

const speed = {
  local: {
    healthWarm: latencySummary(localHealth),
    gradeWarm: latencySummary(localGrade),
  },
  render: {
    coldHealth: latencySummary(renderColdHealth),
    warmHealth: latencySummary(renderWarmHealth),
    warmStart: latencySummary(renderStarts),
    warmAnswersSetupTotal: latencySummary(renderAnswers),
    warmGrade: latencySummary(renderGrades),
  },
};

// Gemini logical call inventory from the local call log plus observed HTTP-driven calls.
const callLogByPhase = {};
for (const line of callLogLines) {
  const key = line.phase;
  callLogByPhase[key] ||= { attempts: 0, ok: 0, failed: 0 };
  callLogByPhase[key].attempts += 1;
  if (line.ok) callLogByPhase[key].ok += 1;
  else callLogByPhase[key].failed += 1;
}
const localSpeedGradeSuccess = localGrade.filter((record) => record.ok === true && record.status === 200).length;
const renderStartSuccess = renderStarts.filter((record) => record.ok === true).length;
const renderMainAnswers = renderAnswers.reduce((sum, record) => sum + (Number.isFinite(record.mainAnswers) ? record.mainAnswers : 0), 0);
const renderGradeSuccess = renderGrades.filter((record) => record.ok === true && record.status === 200).length;
const failedRenderStarts = renderStarts.filter((record) => record.ok !== true);
let renderFailedStartInferredCalls = 0;
for (const record of failedRenderStarts) {
  const body = typeof record.bodyText === "string" ? record.bodyText : "";
  if (body.includes("Unable to prepare the interview")) {
    // Server runs submission check first, then plan generation; this message is the plan-generation error path.
    renderFailedStartInferredCalls += 2;
  } else if (body.includes("Unable to check the submitted code")) {
    renderFailedStartInferredCalls += 1;
  }
}
const geminiCalls = {
  note: "Logical Gemini calls. Local call-log entries cover plan generation, 15 accuracy interviews (follow-up checks + grades), and consistency grades. Internal SDK/client retry attempts are not separately observable. Local speed grades and Render speed calls are inferred from observed HTTP responses/steps; failed Render starts are inferred from the server error message (plan-preparation failure follows a successful submission check).",
  logged: {
    attempts: callLogLines.length,
    ok: callLogLines.filter((line) => line.ok).length,
    failed: callLogLines.filter((line) => !line.ok).length,
    byPhase: callLogByPhase,
  },
  localSpeed: {
    gradeCalls: localSpeedGradeSuccess,
    note: "One grading call per successful HTTP 200 /grade response.",
  },
  renderSpeed: {
    completedStepCalls: renderStartSuccess * 2 + renderMainAnswers + renderGradeSuccess,
    failedStartInferredCalls: renderFailedStartInferredCalls,
    totalInferredCalls: renderStartSuccess * 2 + renderMainAnswers + renderGradeSuccess + renderFailedStartInferredCalls,
    startCalls: renderStartSuccess * 2,
    followUpChecks: renderMainAnswers,
    gradeCalls: renderGradeSuccess,
    note: "Each successful start = submission check + plan generation (2); each main answer = one follow-up check; each successful grade = one grading call. Failed starts are inferred from the returned error path: 'Unable to prepare the interview' implies a successful submission check followed by a failed plan generation (2 logical calls).",
  },
  totalObserved: callLogLines.length + localSpeedGradeSuccess + renderStartSuccess * 2 + renderMainAnswers + renderGradeSuccess + renderFailedStartInferredCalls,
};

const integrity = {};
for (const name of ["answers.json", "solution-tests.json", "problems.mjs"]) {
  const currentHash = createHash("sha256").update(await readFile(new URL(name, root))).digest("hex");
  integrity[name] = {
    precommitSha256: precommit?.sha256?.[name] ?? null,
    currentSha256: currentHash,
    matchesPrecommit: precommit?.sha256?.[name] === currentHash,
  };
}

const summary = {
  marked: "simulated",
  generatedAt: new Date().toISOString(),
  precommit: precommit ? { frozenAt: precommit.frozenAt, sha256: precommit.sha256, note: precommit.note } : null,
  integrity,
  manifest: {
    problems: frozen.map((entry) => ({ problemId: entry.problemId, title: entry.title, topic: entry.topic, questions: entry.plan?.interviewQuestions?.length ?? null })),
    solutionTests: solutionTests
      ? { total_cases: solutionTests.total_cases, passed: solutionTests.passed, failed: solutionTests.failed }
      : null,
    simulatedAnswerCases: answersFile.cases.length,
    csvRows: csvRowCount,
  },
  accuracy,
  consistency,
  speed,
  geminiCalls,
};

await writeFile(new URL("summary.json", root), JSON.stringify(summary, null, 2) + "\n", "utf8");

const lines = [];
const fmt = (value) => (value === null || value === undefined ? "n/a" : String(value));
lines.push("# Understanding Check Evaluation Summary (simulated)");
lines.push("");
lines.push(`Generated at: ${summary.generatedAt}`);
lines.push("");
lines.push("All problems, solutions, answer transcripts, follow-up answers, and probe answers in this evaluation are **simulated**.");
lines.push("");
lines.push("## Integrity");
lines.push("");
lines.push(`Expected verdicts were fixed in \`answers.json\` before accuracy/consistency grading and hash-locked at ${fmt(summary.precommit?.frozenAt)}.`);
for (const [name, result] of Object.entries(integrity)) {
  lines.push(`- \`${name}\` matches precommit hash: **${result.matchesPrecommit}**`);
}
lines.push("");
lines.push("## Problem set and solution verification");
lines.push("");
lines.push("| Problem | Topic | Fixed questions |");
lines.push("| --- | --- | --- |");
for (const problem of summary.manifest.problems) {
  lines.push(`| ${problem.title} | ${problem.topic} | ${problem.questions} |`);
}
lines.push("");
lines.push(`Executed solution tests: **${summary.manifest.solutionTests?.passed}/${summary.manifest.solutionTests?.total_cases}** passed, ${summary.manifest.solutionTests?.failed} failed.`);
lines.push("");
lines.push("## Grading accuracy (15 simulated interviews)");
lines.push("");
lines.push(`Completed: **${accuracy.completedCases}/${accuracy.totalCases}**, expected-verdict matches: **${accuracy.matches}/${accuracy.completedCases}**, error attempts: ${accuracy.errorAttempts}, follow-up questions asked by the real follow-up checker: ${accuracy.totalFollowUpsAsked}/90 checks.`);
lines.push("");
lines.push("| Case | Style | Expected | Observed | Score % | Match | Follow-ups asked |");
lines.push("| --- | --- | --- | --- | --- | --- | --- |");
for (const item of accuracy.cases) {
  lines.push(`| ${item.caseId} | ${item.style} | ${item.expectedVerdict} | ${item.observedVerdict} | ${fmt(item.scorePercent)} | ${item.verdictMatch} | ${fmt(item.followUpsAsked)} |`);
}
lines.push("");
lines.push("## Verdict consistency (3 cases x 5 fresh grades)");
lines.push("");
lines.push("| Case | Style | Completed | Observed verdicts | Verdict consistent | Expected matches | Scores % |");
lines.push("| --- | --- | --- | --- | --- | --- | --- |");
for (const item of consistency.cases) {
  lines.push(`| ${item.caseId} | ${item.style} | ${item.completedRuns}/5 | ${item.observedVerdicts.join(", ")} | ${item.verdictConsistent} | ${item.expectedMatchCount}/${item.completedRuns} | ${item.scorePercents.join(", ")} |`);
}
lines.push("");
lines.push("## Speed (milliseconds)");
lines.push("");
lines.push("| Target | Measurement | N ok | Min | Median | Max | Mean | Errors |");
lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
const speedRows = [
  ["Local HTTP", "GET /health warm", speed.local.healthWarm],
  ["Local HTTP", "POST /grade warm (incl. Gemini)", speed.local.gradeWarm],
  ["Render HTTP", "GET /health cold (first request)", speed.render.coldHealth],
  ["Render HTTP", "GET /health warm", speed.render.warmHealth],
  ["Render HTTP", "POST /interviews warm setup", speed.render.warmStart],
  ["Render HTTP", "POST /answers warm setup total", speed.render.warmAnswersSetupTotal],
  ["Render HTTP", "POST /grade warm (incl. Gemini)", speed.render.warmGrade],
];
for (const [target, label, data] of speedRows) {
  lines.push(`| ${target} | ${label} | ${data.successes}/${data.attempts} | ${fmt(data.latencyMs.min)} | ${fmt(data.latencyMs.median)} | ${fmt(data.latencyMs.max)} | ${fmt(data.latencyMs.mean)} | ${data.failures} |`);
}
lines.push("");
const failedSpeeds = [];
for (const [target, label, data] of speedRows) {
  for (const failure of data.failuresDetail) {
    failedSpeeds.push(`- ${target} / ${label}: status=${fmt(failure.status)}, error=${fmt(failure.error)}, responseBody=${fmt(failure.responseBody)}, latencyMs=${fmt(failure.latencyMs)}`);
  }
}
if (failedSpeeds.length) {
  lines.push("Recorded speed failures:");
  lines.push("");
  lines.push(...failedSpeeds);
  lines.push("");
}
lines.push("## Gemini calls (logical)");
lines.push("");
lines.push(`- Logged local evaluation calls: **${geminiCalls.logged.attempts}** (${geminiCalls.logged.ok} ok, ${geminiCalls.logged.failed} failed before retry/abort).`);
lines.push(`- Local speed grade calls: **${geminiCalls.localSpeed.gradeCalls}**.`);
lines.push(`- Render speed calls inferred: **${geminiCalls.renderSpeed.totalInferredCalls}** = ${geminiCalls.renderSpeed.completedStepCalls} from completed HTTP steps (${geminiCalls.renderSpeed.startCalls} setup, ${geminiCalls.renderSpeed.followUpChecks} follow-up checks, ${geminiCalls.renderSpeed.gradeCalls} grades) + ${geminiCalls.renderSpeed.failedStartInferredCalls} inferred for failed session start${geminiCalls.renderSpeed.failedStartInferredCalls === 1 ? "" : "s"}.`);
lines.push(`- Total observed/inferred logical Gemini calls: **${geminiCalls.totalObserved}**.`);
lines.push("");
lines.push(`> ${geminiCalls.note}`);
lines.push("");
lines.push(`CSV rows appended to results.csv: ${summary.manifest.csvRows}.`);
lines.push("");
await writeFile(new URL("summary.md", root), lines.join("\n"), "utf8");
console.log(JSON.stringify(summary, null, 2));
