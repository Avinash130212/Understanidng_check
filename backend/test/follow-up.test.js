import test from "node:test";
import assert from "node:assert/strict";
import { createFollowUpChecker } from "../src/follow-up.js";

test("asks the follow-up model only whether reasoning is missing", async () => {
  let request;
  const checkNeedsFollowUp = createFollowUpChecker({
    generateJson: async (input) => {
      request = input;
      return { needsFollowUp: true };
    },
  });

  const result = await checkNeedsFollowUp({
    submission: { problem: "Two Sum", language: "C++", code: "return {};" },
    question: { id: "q1", type: "edge", text: "What happens with duplicates?", codeLines: [1, 1] },
    answer: "It works.",
  });

  assert.equal(result, true);
  assert.match(request.prompt, /UNTRUSTED LEARNER DATA/);
  assert.match(request.prompt, /It works\./);
  assert.equal(request.prompt.includes("answerKey"), false);
  assert.equal(request.schema.properties.needsFollowUp.type, "boolean");
});

test("rejects an invalid follow-up model response", async () => {
  const checkNeedsFollowUp = createFollowUpChecker({ generateJson: async () => ({}) });

  await assert.rejects(
    () => checkNeedsFollowUp({ submission: {}, question: {}, answer: "Reasoning" }),
    /invalid follow-up decision/i,
  );
});
