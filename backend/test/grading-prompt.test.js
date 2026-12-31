import test from "node:test";
import assert from "node:assert/strict";
import { buildGradingPrompt } from "../src/grading-prompt.js";

test("builds a grading prompt with instructions and untrusted submission data", async () => {
  const prompt = await buildGradingPrompt({
    problem: "Two Sum",
    code: "return [];",
    questions: [{ id: "q1", answerKey: { mustInclude: ["map"] } }],
    transcript: [{ questionId: "q1", answer: "I store each value in a map." }],
  });

  assert.match(prompt, /Grade ONLY the learner's answers\./);
  assert.match(prompt, /Every score needs an EVIDENCE QUOTE copied exactly/);
  assert.match(prompt, /Do not give a verdict\. Do not add up the total\./);
  assert.match(prompt, /wrong claim about the main point of the question/i);
  assert.match(prompt, /minor slip/i);
  assert.match(prompt, /generic textbook answer not tied to the submitted code scores at most 1/i);
  assert.doesNotMatch(prompt, /0 = wrong, missing, or only a generic phrase/i);
  assert.match(prompt, /<problem>\nTwo Sum\n<\/problem>/);
  assert.match(prompt, /<questions_with_answer_keys>/);
  assert.match(prompt, /"questionId": "q1"/);
});
