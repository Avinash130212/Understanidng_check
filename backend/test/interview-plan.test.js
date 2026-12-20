import test from "node:test";
import assert from "node:assert/strict";
import { toPublicQuestion, validateInterviewPlan } from "../src/interview-plan.js";

function question(id, type, overrides = {}) {
  const isTwist = type === "twist";

  return {
    id,
    type,
    text: `A specific ${type} question?`,
    codeLines: [1, 3],
    answerKey: {
      mustInclude: ["A code-specific explanation"],
      memorizedSoundsLike: "A generic answer without a reason.",
      ...(isTwist ? {
        solutionSurvives: true,
        why: "The existing invariant still holds.",
        ifFalseWhatChanges: "",
      } : {}),
    },
    ...overrides,
  };
}

const validPlan = {
  problemSummary: "Find two values meeting a target.",
  assumptions: ["The input is an array."],
  interviewQuestions: [
    question("q1", "code"),
    question("q2", "approach"),
    question("q3", "edge"),
    question("q4", "edge", { codeLines: null }),
    question("q5", "twist"),
    question("q6", "twist", { answerKey: {
      mustInclude: ["The original code needs a sorted input."],
      memorizedSoundsLike: "It breaks.",
      solutionSurvives: false,
      why: "The input is no longer guaranteed to be sorted.",
      ifFalseWhatChanges: "Sort first or use a hash map.",
    } }),
  ],
};

test("accepts a six-question plan that includes every required question type", () => {
  assert.equal(validateInterviewPlan(validPlan), true);
});

test("accepts an approach-specific mix that shifts the remaining slots", () => {
  const adaptivePlan = structuredClone(validPlan);
  adaptivePlan.interviewQuestions[5] = question("q6", "code");

  assert.equal(validateInterviewPlan(adaptivePlan), true);
});

test("rejects a plan missing a required question type", () => {
  const invalidPlan = structuredClone(validPlan);
  invalidPlan.interviewQuestions[4] = question("q5", "code");
  invalidPlan.interviewQuestions[5] = question("q6", "code");

  assert.equal(validateInterviewPlan(invalidPlan), false);
});

test("rejects a plan with no code question tied to submitted lines", () => {
  const invalidPlan = structuredClone(validPlan);
  invalidPlan.interviewQuestions[0].codeLines = null;

  assert.equal(validateInterviewPlan(invalidPlan), false);
});

test("rejects a question without a complete answer key", () => {
  const invalidPlan = structuredClone(validPlan);
  delete invalidPlan.interviewQuestions[0].answerKey.memorizedSoundsLike;

  assert.equal(validateInterviewPlan(invalidPlan), false);
});

test("rejects a question with no required answer-key points", () => {
  const invalidPlan = structuredClone(validPlan);
  invalidPlan.interviewQuestions[0].answerKey.mustInclude = [];

  assert.equal(validateInterviewPlan(invalidPlan), false);
});

test("rejects a question with invalid code line numbers", () => {
  const invalidPlan = structuredClone(validPlan);
  invalidPlan.interviewQuestions[0].codeLines = [4, 2];

  assert.equal(validateInterviewPlan(invalidPlan), false);
});

test("rejects a twist without its survival decision and explanation", () => {
  const invalidPlan = structuredClone(validPlan);
  delete invalidPlan.interviewQuestions[4].answerKey.solutionSurvives;

  assert.equal(validateInterviewPlan(invalidPlan), false);
});

test("removes private answer keys from a browser-facing question", () => {
  const publicQuestion = toPublicQuestion(validPlan.interviewQuestions[4]);

  assert.deepEqual(publicQuestion, {
    id: "q5",
    type: "twist",
    text: "A specific twist question?",
    codeLines: [1, 3],
  });
  assert.equal("answerKey" in publicQuestion, false);
});
