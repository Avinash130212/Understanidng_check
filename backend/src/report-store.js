import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export async function appendReport(filePath, report) {
  await mkdir(dirname(filePath), { recursive: true });
  await appendFile(filePath, `${JSON.stringify(report)}\n`, "utf8");
}
