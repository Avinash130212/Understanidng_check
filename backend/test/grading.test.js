import test from "node:test";
import assert from "node:assert/strict";
import { appConfig } from "../../config/app-config.js";
import { createGrader, evaluateGradingResult, gradeValidationError } from "../src/grading.js";

function dimension(score, overrides = {}) {
  return {
    assessed: true,
    score,
    evidence: `Learner said the answer with score ${score}.`,
    reason: `Reason for score ${score}.`,
    ...overrides,
  };
}

function gradingResult(overrides = {}) {
  return {
    dimensions: {
      constraint_twist: dimension(2),
      edge_cases: dimension(2),
      why_this_approach: dimension(2),
      code_explanation: dimension(2),
      pattern_recognition: dimension(2),
      time_space_complexity: dimension(2),
      dry_run: dimension(2),
      ...overrides,
    },
  };
}

test("gives an understood verdict for a fully reasoned interview", () => {
  const grade = evaluateGradingResult(gradingResult());

  assert.equal(grade.verdict, "understood");
  assert.equal(grade.verdictLabel, "Understood");
  assert.equal(grade.scorePercent, 100);
  assert.equal(grade.weightedScore, 36);
  assert.equal(grade.maxWeightedScore, 36);
  assert.equal(grade.assessedWeight, 18);
  assert.equal(grade.dimensions.length, Object.keys(appConfig.weights).length);
});

test("uses the 75 percent threshold for understood", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(0),
    time_space_complexity: dimension(1),
  }));

  assert.equal(grade.scorePercent, 75);
  assert.equal(grade.verdict, "understood");
});

test("uses the 50 percent threshold for partially understood", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(1),
    edge_cases: dimension(1),
    why_this_approach: dimension(1),
    code_explanation: dimension(1),
    pattern_recognition: dimension(1),
    time_space_complexity: dimension(1),
    dry_run: dimension(1),
  }));

  assert.equal(grade.scorePercent, 50);
  assert.equal(grade.verdict, "partially_understood");
});

test("labels low scores as likely memorized", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(0),
    edge_cases: dimension(0),
    why_this_approach: dimension(0),
    code_explanation: dimension(1),
    pattern_recognition: dimension(0),
    time_space_complexity: dimension(0),
    dry_run: dimension(1),
  }));

  assert.equal(grade.verdict, "memorized");
  assert.equal(grade.verdictLabel, "Likely memorized");
});

test("excludes unassessed dimensions from the weighted total", () => {
  const grade = evaluateGradingResult(gradingResult({
    dry_run: { assessed: false, score: null, evidence: "", reason: "No question asked for a trace." },
  }));

  assert.equal(grade.assessedWeight, 17);
  assert.equal(grade.maxWeightedScore, 34);
  assert.equal(grade.scorePercent, 100);
  assert.equal(grade.verdict, "understood");
  assert.deepEqual(grade.dimensions.find((item) => item.key === "dry_run"), {
    key: "dry_run",
    label: "Dry run",
    weight: 1,
    assessed: false,
    score: null,
    maxScore: 2,
    evidence: "",
    reason: "No question asked for a trace.",
  });
});

test("returns not enough evidence when no dimension was assessed", () => {
  const dimensions = Object.fromEntries(Object.keys(appConfig.weights).map((key) => [
    key,
    { assessed: false, score: null, evidence: "", reason: "Not assessed." },
  ]));

  const grade = evaluateGradingResult({ dimensions });

  assert.equal(grade.verdict, "not_enough_evidence");
  assert.equal(grade.verdictLabel, "Not enough evidence");
  assert.equal(grade.scorePercent, 0);
  assert.equal(grade.assessedWeight, 0);
});

test("rejects an assessed dimension with a missing evidence quote", () => {
  const result = gradingResult({
    edge_cases: dimension(2, { evidence: "   " }),
  });

  assert.match(gradeValidationError(result), /evidence must quote/i);
  assert.throws(() => evaluateGradingResult(result), /invalid grading result/i);
});

test("rejects an assessed dimension with an invalid score", () => {
  for (const invalidScore of [3, -1, 1.5, null, "2"]) {
    const result = gradingResult({
      edge_cases: dimension(invalidScore),
    });
    assert.match(gradeValidationError(result), /score must be 0, 1, or 2/i);
  }
});

test("rejects a grading response missing a rubric dimension", () => {
  const result = gradingResult();
  delete result.dimensions.dry_run;

  assert.match(gradeValidationError(result), /dry_run is missing/i);
});

test("caps the score when neither constraint_twist nor edge_cases scores 2 and one scores 0", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(0),
    edge_cases: dimension(1),
  }));

  assert.equal(grade.rawScorePercent, 67);
  assert.equal(grade.scorePercent, 49);
  assert.equal(grade.scoreCapApplied, true);
  assert.equal(grade.verdict, "memorized");
});

test("does not cap when one of the two high-weight dimensions scores 2", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(0),
    edge_cases: dimension(2),
  }));

  assert.equal(grade.rawScorePercent, 78);
  assert.equal(grade.scorePercent, 78);
  assert.equal(grade.scoreCapApplied, false);
  assert.equal(grade.verdict, "understood");
});

test("does not cap when neither scores 2 but neither scores 0", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(1),
    edge_cases: dimension(1),
  }));

  assert.equal(grade.rawScorePercent, 78);
  assert.equal(grade.scorePercent, 78);
  assert.equal(grade.scoreCapApplied, false);
  assert.equal(grade.verdict, "understood");
});

test("caps when one dimension is unassessed and the other scores 0", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(0),
    edge_cases: { assessed: false, score: null, evidence: "", reason: "Not assessed." },
  }));

  assert.equal(grade.scoreCapApplied, true);
  assert.equal(grade.scorePercent, 49);
  assert.equal(grade.verdict, "memorized");
});

test("keeps an already low capped score unchanged", () => {
  const grade = evaluateGradingResult(gradingResult({
    constraint_twist: dimension(0),
    edge_cases: dimension(1),
    why_this_approach: dimension(0),
    code_explanation: dimension(0),
    pattern_recognition: dimension(0),
    time_space_complexity: dimension(0),
    dry_run: dimension(0),
  }));

  assert.equal(grade.rawScorePercent, 11);
  assert.equal(grade.scorePercent, 11);
  assert.equal(grade.scoreCapApplied, true);
  assert.equal(grade.verdict, "memorized");
});

test("corrects one invalid grading response before succeeding", async () => {
  const requests = [];
  const result = gradingResult();
  const gradeInterview = createGrader({
    generateJson: async (request) => {
      requests.push(request);
      return requests.length === 1
        ? { dimensions: { ...result.dimensions, edge_cases: dimension(2, { evidence: "" }) } }
        : result;
    },
  });

  const grade = await gradeInterview({
    problem: "Two Sum",
    code: "return [];",
    questions: [{ id: "q1", answerKey: { mustInclude: ["map"] } }],
    transcript: [{ questionId: "q1", answer: "I store values in a map." }],
  });

  assert.equal(grade.verdict, "understood");
  assert.equal(requests.length, 2);
  assert.equal(requests[0].prompt.includes("CORRECTION REQUIRED"), false);
  assert.match(requests[1].prompt, /CORRECTION REQUIRED/);
  assert.match(requests[0].prompt, /I store values in a map\./);
});

test("throws when Gemini keeps returning invalid grading results", async () => {
  let calls = 0;
  const gradeInterview = createGrader({
    generateJson: async () => {
      calls += 1;
      return { dimensions: {} };
    },
  });

  await assert.rejects(
    () => gradeInterview({ problem: "Two Sum", code: "return [];", questions: [], transcript: [] }),
    /invalid grading result/i,
  );
  assert.equal(calls, 2);
});
