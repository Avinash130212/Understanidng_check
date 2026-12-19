import test from "node:test";
import assert from "node:assert/strict";
import { startInterview } from "../src/api.js";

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
