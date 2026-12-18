import test from "node:test";
import assert from "node:assert/strict";
import { validateInterviewStart } from "../src/validation.js";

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
