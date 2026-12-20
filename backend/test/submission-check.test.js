import test from "node:test";
import assert from "node:assert/strict";
import { decideSubmissionCheck } from "../src/submission-check.js";

const submission = {
  problem: "Two Sum",
  language: "C++",
  code: "line 1\nline 2\nline 3",
};

function checkResult(overrides = {}) {
  return {
    syntaxValid: true,
    syntaxIssues: [],
    matchesProblem: true,
    relevanceIssue: "",
    detectedApproach: "Brute-force nested loops checking every pair.",
    algorithmPattern: "Brute force",
    timeComplexity: "O(n^2)",
    spaceComplexity: "O(1)",
    keyCodeLines: [{ start: 1, end: 2, why: "Loops over every pair." }],
    assumptions: ["Exactly one solution exists."],
    likelyEdgeCases: ["Duplicate values."],
    likelyConstraintTwists: ["Larger input size."],
    recommendedQuestionFocus: ["Loop boundaries", "Scaling behavior"],
    ...overrides,
  };
}

test("accepts a valid submission and returns the tailored analysis", () => {
  const decision = decideSubmissionCheck(checkResult(), submission);

  assert.equal(decision.ok, true);
  assert.equal(decision.analysis.detectedApproach, "Brute-force nested loops checking every pair.");
  assert.deepEqual(decision.analysis.keyCodeLines, [{ start: 1, end: 2, why: "Loops over every pair." }]);
});

test("rejects a submission with a syntax error", () => {
  const decision = decideSubmissionCheck(checkResult({
    syntaxValid: false,
    syntaxIssues: ["Missing closing brace."],
  }), submission);

  assert.equal(decision.ok, false);
  assert.equal(decision.code, "syntax_error");
  assert.match(decision.message, /C\+\+ code is not syntactically valid/i);
  assert.match(decision.message, /Missing closing brace/i);
});

test("rejects code that does not match the problem", () => {
  const decision = decideSubmissionCheck(checkResult({
    matchesProblem: false,
    relevanceIssue: "The code sorts the array instead of returning two indices.",
  }), submission);

  assert.equal(decision.ok, false);
  assert.equal(decision.code, "wrong_problem");
  assert.match(decision.message, /not appear to be an appropriate solution/i);
  assert.match(decision.message, /sorts the array/i);
});

test("filters out-of-range key code lines from the analysis", () => {
  const decision = decideSubmissionCheck(checkResult({
    keyCodeLines: [
      { start: 1, end: 2, why: "Valid range." },
      { start: 1, end: 99, why: "Outside the submitted code." },
    ],
  }), submission);

  assert.equal(decision.ok, true);
  assert.deepEqual(decision.analysis.keyCodeLines, [{ start: 1, end: 2, why: "Valid range." }]);
});

test("rejects a malformed check response", () => {
  assert.throws(
    () => decideSubmissionCheck(checkResult({ syntaxIssues: "not an array" }), submission),
    /invalid submission check/i,
  );
});
