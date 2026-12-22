import test from "node:test";
import assert from "node:assert/strict";
import { gradeInterview, startInterview } from "../src/api.js";

test("requests grading for a finished interview session", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ verdict: "understood", scorePercent: 88, dimensions: [] }) };
  };

  try {
    const result = await gradeInterview("session-1");
    assert.equal(request.url, "/api/v1/interviews/session-1/grade");
    assert.equal(request.options.method, "POST");
    assert.equal(result.verdict, "understood");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("stops a stalled interview-start request and returns a retryable error", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener("abort", () => reject(options.signal.reason));
  });

  try {
    await assert.rejects(
      () => startInterview({ problem: "Two Sum", language: "C++", code: "return {};" }, { timeoutMs: 1 }),
      /taking too long/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
