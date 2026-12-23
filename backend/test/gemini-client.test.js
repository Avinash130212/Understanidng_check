import test from "node:test";
import assert from "node:assert/strict";
import {
  extractGeminiText,
  fetchWithTimeout,
  isTransientGeminiError,
  parseGeminiJson,
  retryGeminiRequest,
} from "../src/llm/gemini-client.js";

test("turns a stalled Gemini request into a clear timeout error", async () => {
  const fetchFn = (_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener("abort", () => reject(options.signal.reason));
  });

  await assert.rejects(
    () => fetchWithTimeout("https://example.test", {}, { fetchFn, timeoutMs: 1 }),
    /timed out/i,
  );
});

test("extracts text from a Gemini SDK response", () => {
  assert.equal(extractGeminiText({ text: "{\"ok\":true}" }), "{\"ok\":true}");
});

test("falls back to candidate parts when the text getter is unavailable", () => {
  const response = {
    candidates: [{ content: { parts: [{ text: "hel" }, { text: "lo" }] } }],
  };
  assert.equal(extractGeminiText(response), "hello");
});

test("parses plain and fenced JSON text", () => {
  assert.deepEqual(parseGeminiJson("{\"ok\":true}"), { ok: true });
  assert.deepEqual(parseGeminiJson("```json\n{\"ok\":true}\n```"), { ok: true });
});

test("throws a clear error for invalid JSON", () => {
  assert.throws(() => parseGeminiJson("not json"), /invalid interview-plan JSON/i);
});

test("classifies transient Gemini failures", () => {
  assert.equal(isTransientGeminiError({ status: 503 }), true);
  assert.equal(isTransientGeminiError({ status: 429 }), true);
  assert.equal(isTransientGeminiError({ code: "UNAVAILABLE" }), true);
  assert.equal(isTransientGeminiError(new Error("This model is currently experiencing high demand.")), true);
  assert.equal(isTransientGeminiError({ status: 400 }), false);
  assert.equal(isTransientGeminiError(new Error("API key not valid.")), false);
  assert.equal(isTransientGeminiError(new Error("Gemini request timed out after 45 seconds.")), false);
});

test("retries transient Gemini errors with exponential backoff", async () => {
  const delays = [];
  let calls = 0;
  const value = await retryGeminiRequest(
    async () => {
      calls += 1;
      if (calls <= 2) throw Object.assign(new Error("high demand"), { status: 503 });
      return "ok";
    },
    {
      maxRetries: 3,
      retryBaseDelayMs: 500,
      sleep: async (ms) => delays.push(ms),
    },
  );

  assert.equal(value, "ok");
  assert.equal(calls, 3);
  assert.deepEqual(delays, [500, 1000]);
});

test("does not retry non-transient Gemini errors", async () => {
  let calls = 0;
  await assert.rejects(
    () => retryGeminiRequest(
      async () => {
        calls += 1;
        throw Object.assign(new Error("API key not valid"), { status: 400 });
      },
      { sleep: async () => assert.fail("should not wait") },
    ),
    /API key not valid/,
  );
  assert.equal(calls, 1);
});

test("stops after the configured retry limit", async () => {
  let calls = 0;
  await assert.rejects(
    () => retryGeminiRequest(
      async () => {
        calls += 1;
        throw Object.assign(new Error("high demand"), { status: 503 });
      },
      { maxRetries: 2, retryBaseDelayMs: 10, sleep: async () => {} },
    ),
    /high demand/,
  );
  assert.equal(calls, 3);
});
