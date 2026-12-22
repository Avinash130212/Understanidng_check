import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appendGrade } from "../src/grade-store.js";

test("appends a grading result as one JSON line", async () => {
  const directory = await mkdtemp(join(tmpdir(), "understanding-check-"));
  const filePath = join(directory, "grades.jsonl");
  const record = {
    sessionId: "s1",
    gradedAt: "2026-12-23T10:00:00.000Z",
    verdict: "partially_understood",
    scorePercent: 61,
    dimensions: [],
  };

  await appendGrade(filePath, record);

  const [line] = (await readFile(filePath, "utf8")).trim().split("\n");
  assert.deepEqual(JSON.parse(line), record);
});
