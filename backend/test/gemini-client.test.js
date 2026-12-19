import test from "node:test";
import assert from "node:assert/strict";
import { extractGeminiText, fetchWithTimeout, parseGeminiJson } from "../src/llm/gemini-client.js";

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
