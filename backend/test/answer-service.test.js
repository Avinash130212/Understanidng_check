import test from "node:test";
import assert from "node:assert/strict";
import { submitAnswer } from "../src/answer-service.js";

const questions = [
  {
    id: "q1", type: "edge", text: "What happens for duplicate values?", codeLines: [2, 4],
    answerKey: { mustInclude: ["trace"], memorizedSoundsLike: "It works." },
  },
  {
    id: "q2", type: "approach", text: "Why use this approach?", codeLines: null,
    answerKey: { mustInclude: ["complexity"], memorizedSoundsLike: "It is good." },
  },
];

function session() {
  return { id: "session-1", submission: { problem: "Two Sum", language: "C++", code: "line 1\nline 2\nline 3\nline 4" }, plan: { interviewQuestions: structuredClone(questions) }, answers: [], currentQuestionIndex: 0 };
}

test("keeps a shallow answer on its question and requests one follow-up", async () => {
  const interview = session();
  const result = await submitAnswer(interview, "duplicates", async () => ({
    needsFollowUp: true,
    followUp: "Walk me through your code step by step on that input.",
  }));

  assert.deepEqual(result, { followUp: "Walk me through your code step by step on that input." });
  assert.equal(interview.currentQuestionIndex, 0);
  assert.deepEqual(interview.answers, [{ questionId: "q1", answer: "duplicates", followUpAnswer: null, followUpAsked: true }]);
});

test("advances to the next browser-safe question when an answer has reasoning", async () => {
  const interview = session();
  const result = await submitAnswer(interview, "The second loop checks every later value, so it finds the valid pair.", async () => ({
    needsFollowUp: false,
    followUp: "",
  }));

  assert.deepEqual(result, { next: { id: "q2", type: "approach", text: "Why use this approach?", codeLines: null } });
  assert.equal(interview.currentQuestionIndex, 1);
  assert.equal("answerKey" in result.next, false);
});

test("saves a follow-up answer with its main answer and does not ask twice", async () => {
  const interview = session();
  let followUpChecks = 0;
  const check = async () => {
    followUpChecks += 1;
    return { needsFollowUp: true, followUp: "Walk me through your code step by step on that input." };
  };

  await submitAnswer(interview, "duplicates", check);
  const result = await submitAnswer(interview, "At i zero, j starts at one, so the equal values are still compared.", check);

  assert.equal(followUpChecks, 1);
  assert.deepEqual(result, { next: { id: "q2", type: "approach", text: "Why use this approach?", codeLines: null } });
  assert.deepEqual(interview.answers[0], {
    questionId: "q1",
    answer: "duplicates",
    followUpAnswer: "At i zero, j starts at one, so the equal values are still compared.",
    followUpAsked: true,
  });
});

test("uses the context-specific follow-up returned for a non-edge question", async () => {
  const interview = session();
  interview.currentQuestionIndex = 1;

  const result = await submitAnswer(interview, "It is faster.", async () => ({
    needsFollowUp: true,
    followUp: "Which loop makes this faster than checking every pair?",
  }));

  assert.deepEqual(result, { followUp: "Which loop makes this faster than checking every pair?" });
});

test("falls back to a type-specific follow-up if the model returns empty text", async () => {
  const interview = session();
  interview.currentQuestionIndex = 1;

  const result = await submitAnswer(interview, "It is faster.", async () => ({
    needsFollowUp: true,
    followUp: "   ",
  }));

  assert.deepEqual(result, {
    followUp: "What makes that approach necessary here, and how does your code implement it?",
  });
});

test("returns done after the last answer", async () => {
  const interview = session();
  interview.currentQuestionIndex = 1;

  const result = await submitAnswer(interview, "It trades time for simple exhaustive checking.", async () => ({
    needsFollowUp: false,
    followUp: "",
  }));

  assert.deepEqual(result, { done: true });
  assert.equal(interview.currentQuestionIndex, 2);
});
