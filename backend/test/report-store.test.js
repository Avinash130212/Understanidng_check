import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendReport } from "../src/report-store.js";

test("appends a question report as one JSON line", async () => {
  const directory = await mkdtemp(join(tmpdir(), "understanding-check-"));
  const filePath = join(directory, "reports.jsonl");

  await appendReport(filePath, { sessionId: "s1", questionId: "q1", note: "This does not match my code." });

  const [line] = (await readFile(filePath, "utf8")).trim().split("\n");
  assert.deepEqual(JSON.parse(line), {
    sessionId: "s1",
    questionId: "q1",
    note: "This does not match my code.",
  });
});
