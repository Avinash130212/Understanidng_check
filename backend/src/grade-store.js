import { appendFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

export async function appendGrade(filePath, gradeRecord) {
  await mkdir(dirname(filePath), { recursive: true });
  await appendFile(filePath, `${JSON.stringify(gradeRecord)}\n`, "utf8");
}
