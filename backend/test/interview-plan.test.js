import test from "node:test";
import assert from "node:assert/strict";
import { validateInterviewPlan } from "../src/interview-plan.js";

const dimensions = Object.fromEntries([
  "constraint_twist", "edge_cases", "why_this_approach", "code_explanation",
  "pattern_recognition", "time_space_complexity", "dry_run",
].map((name) => [name, { expectedKeyPoints: ["A relevant point"] }]));

const validPlan = {
  problemSummary: "Find two values meeting a target.",
  assumptions: ["The input is an array."],
  dimensions,
  interviewQuestions: [
    { id: "q1", dimension: "code_explanation", text: "What does the map store?" },
    { id: "q2", dimension: "edge_cases", text: "What happens with duplicates?" },
    { id: "q3", dimension: "constraint_twist", text: "What changes without extra space?" },
    { id: "q4", dimension: "why_this_approach", text: "Why choose this approach?" },
    { id: "q5", dimension: "time_space_complexity", text: "What is the complexity?" },
  ],
};

test("accepts a complete five-question interview plan", () => {
  assert.equal(validateInterviewPlan(validPlan), true);
});

test("rejects a plan that skips a rubric dimension", () => {
  const incompletePlan = structuredClone(validPlan);
  delete incompletePlan.dimensions.edge_cases;
  assert.equal(validateInterviewPlan(incompletePlan), false);
});

test("rejects a plan with the wrong number of questions", () => {
  const shortPlan = structuredClone(validPlan);
  shortPlan.interviewQuestions.pop();
  assert.equal(validateInterviewPlan(shortPlan), false);
});
