import test from "node:test";
import assert from "node:assert/strict";
import { createFollowUpChecker } from "../src/follow-up.js";

test("returns a context-specific follow-up when reasoning is missing", async () => {
  let request;
  const checkNeedsFollowUp = createFollowUpChecker({
    generateJson: async (input) => {
      request = input;
      return { needsFollowUp: true, followUp: "Which line handles duplicate values?" };
    },
  });

  const result = await checkNeedsFollowUp({
    submission: { problem: "Two Sum", language: "C++", code: "return {};" },
    question: { id: "q1", type: "edge", text: "What happens with duplicates?", codeLines: [1, 1] },
    answer: "It works.",
  });

  assert.deepEqual(result, {
    needsFollowUp: true,
    followUp: "Which line handles duplicate values?",
  });
  assert.match(request.prompt, /UNTRUSTED LEARNER DATA/);
  assert.match(request.prompt, /It works\./);
  assert.match(request.prompt, /Do not use the same generic "Why\?"/);
  assert.equal(request.prompt.includes("answerKey"), false);
  assert.equal(request.schema.properties.needsFollowUp.type, "boolean");
  assert.equal(request.schema.properties.followUp.type, "string");
});

test("clears the follow-up text when no follow-up is needed", async () => {
  const checkNeedsFollowUp = createFollowUpChecker({
    generateJson: async () => ({ needsFollowUp: false, followUp: "This should be ignored." }),
  });

  const result = await checkNeedsFollowUp({
    submission: { problem: "Two Sum", language: "C++", code: "return {};" },
    question: { id: "q1", type: "approach", text: "Why this approach?", codeLines: null },
    answer: "Because the nested loops check every pair.",
  });

  assert.deepEqual(result, { needsFollowUp: false, followUp: "" });
});

test("rejects an invalid follow-up model response", async () => {
  const checkNeedsFollowUp = createFollowUpChecker({ generateJson: async () => ({}) });

  await assert.rejects(
    () => checkNeedsFollowUp({ submission: {}, question: {}, answer: "Reasoning" }),
    /invalid follow-up decision/i,
  );
});
