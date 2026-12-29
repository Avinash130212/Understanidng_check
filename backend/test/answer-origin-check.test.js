import test from "node:test";
import assert from "node:assert/strict";
import { createAnswerOriginChecker, decideAnswerOrigin } from "../src/answer-origin-check.js";

const input = {
  submission: { problem: "Two Sum", language: "C++", code: "return {};" },
  question: { id: "q1", type: "code", text: "Which loop finds the pair?", codeLines: [1, 2] },
  answer: "The inner loop starts after i and compares each later value.",
};

test("only flags high-confidence AI-generated answers", () => {
  assert.equal(decideAnswerOrigin({ isAiGenerated: true, confidence: 0.9, reason: "Generic boilerplate." }).flagged, true);
  assert.equal(decideAnswerOrigin({ isAiGenerated: true, confidence: 0.8, reason: "Generic boilerplate." }).flagged, true);
  assert.equal(decideAnswerOrigin({ isAiGenerated: true, confidence: 0.79, reason: "Uncertain." }).flagged, false);
  assert.equal(decideAnswerOrigin({ isAiGenerated: false, confidence: 0.99, reason: "In their own words." }).flagged, false);
});

test("rejects a malformed model response", () => {
  assert.throws(
    () => decideAnswerOrigin({ isAiGenerated: "yes", confidence: 0.9, reason: "" }),
    /invalid answer origin check/i,
  );
  assert.throws(
    () => decideAnswerOrigin({ isAiGenerated: true, confidence: 1.4, reason: "" }),
    /invalid answer origin check/i,
  );
});

test("sends only browser-safe question data and treats learner content as untrusted", async () => {
  let request;
  const checkAnswerOrigin = createAnswerOriginChecker({
    generateJson: async (options) => {
      request = options;
      return { isAiGenerated: false, confidence: 0.1, reason: "Terse but plausible." };
    },
  });

  const result = await checkAnswerOrigin(input);

  assert.deepEqual(result, { flagged: false, confidence: 0.1, reason: "Terse but plausible." });
  assert.match(request.prompt, /UNTRUSTED LEARNER DATA/);
  assert.match(request.prompt, /Which loop finds the pair\?/);
  assert.match(request.prompt, /The inner loop starts after i/);
  assert.equal(request.prompt.includes("answerKey"), false);
  assert.equal(request.schema.properties.isAiGenerated.type, "boolean");
  assert.equal(request.schema.properties.confidence.type, "number");
  assert.equal(request.temperature, 0);
});

test("retries once after invalid JSON from the model", async () => {
  let calls = 0;
  const checkAnswerOrigin = createAnswerOriginChecker({
    generateJson: async () => {
      calls += 1;
      if (calls === 1) throw new Error("Gemini returned an invalid JSON response.");
      return { isAiGenerated: true, confidence: 0.95, reason: "Polished generic template." };
    },
  });

  const result = await checkAnswerOrigin(input);
  assert.equal(calls, 2);
  assert.equal(result.flagged, true);
});

test("throws when the model keeps returning an invalid schema", async () => {
  const checkAnswerOrigin = createAnswerOriginChecker({ generateJson: async () => ({}) });

  await assert.rejects(
    () => checkAnswerOrigin(input),
    /invalid answer origin check/i,
  );
});
