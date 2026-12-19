import test from "node:test";
import assert from "node:assert/strict";
import { validateInterviewAnswer, validateInterviewStart } from "../src/validation.js";

const validSubmission = {
  problem: "Two Sum",
  language: "JavaScript",
  code: "function twoSum() { return []; }",
};

test("accepts a valid supported-language submission", () => {
  assert.equal(validateInterviewStart(validSubmission).ok, true);
});

test("rejects an unsupported language", () => {
  const result = validateInterviewStart({ ...validSubmission, language: "Ruby" });
  assert.deepEqual(result, { ok: false, error: "Choose C++, Python, Java, or JavaScript." });
});

test("rejects missing code", () => {
  const result = validateInterviewStart({ ...validSubmission, code: "   " });
  assert.deepEqual(result, { ok: false, error: "Provide the accepted solution code." });
});

test("normalizes literal newline escapes before returning the code", () => {
  const result = validateInterviewStart({
    ...validSubmission,
    code: "function twoSum() {\\n  return [];\\n}",
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.code, "function twoSum() {\n  return [];\n}");
});

test("rejects an empty interview answer", () => {
  assert.deepEqual(validateInterviewAnswer({ answer: "   " }), {
    ok: false,
    error: "Provide an answer before continuing.",
  });
});

test("rejects an interview answer longer than 4000 characters", () => {
  assert.deepEqual(validateInterviewAnswer({ answer: "a".repeat(4001) }), {
    ok: false,
    error: "Keep each answer to 4000 characters or fewer.",
  });
});
