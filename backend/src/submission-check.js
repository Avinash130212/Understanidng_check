import { readFile } from "node:fs/promises";
import { appConfig } from "../../config/app-config.js";
import { createGeminiClient } from "./llm/gemini-client.js";

const submissionCheckSchema = {
  type: "object",
  properties: {
    syntaxValid: { type: "boolean" },
    syntaxIssues: { type: "array", items: { type: "string" } },
    matchesProblem: { type: "boolean" },
    relevanceIssue: { type: "string" },
    detectedApproach: { type: "string" },
    algorithmPattern: { type: "string" },
    timeComplexity: { type: "string" },
    spaceComplexity: { type: "string" },
    keyCodeLines: {
      type: "array",
      items: {
        type: "object",
        properties: {
          start: { type: "integer", minimum: 1 },
          end: { type: "integer", minimum: 1 },
          why: { type: "string" },
        },
        required: ["start", "end", "why"],
      },
    },
    assumptions: { type: "array", items: { type: "string" } },
    likelyEdgeCases: { type: "array", items: { type: "string" } },
    likelyConstraintTwists: { type: "array", items: { type: "string" } },
    recommendedQuestionFocus: { type: "array", items: { type: "string" } },
  },
  required: [
    "syntaxValid",
    "syntaxIssues",
    "matchesProblem",
    "relevanceIssue",
    "detectedApproach",
    "algorithmPattern",
    "timeComplexity",
    "spaceComplexity",
    "keyCodeLines",
    "assumptions",
    "likelyEdgeCases",
    "likelyConstraintTwists",
    "recommendedQuestionFocus",
  ],
};

const stringArrayFields = [
  "syntaxIssues",
  "assumptions",
  "likelyEdgeCases",
  "likelyConstraintTwists",
  "recommendedQuestionFocus",
];

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function normalizeKeyCodeLines(value, codeLineCount) {
  if (!Array.isArray(value)) return [];

  return value.filter((line) => line
    && Number.isInteger(line.start)
    && Number.isInteger(line.end)
    && line.start >= 1
    && line.start <= line.end
    && line.end <= codeLineCount
    && typeof line.why === "string"
    && line.why.trim());
}

export function decideSubmissionCheck(result, submission) {
  if (!result || typeof result !== "object"
    || typeof result.syntaxValid !== "boolean"
    || typeof result.matchesProblem !== "boolean"
    || typeof result.relevanceIssue !== "string"
    || typeof result.detectedApproach !== "string"
    || typeof result.algorithmPattern !== "string"
    || typeof result.timeComplexity !== "string"
    || typeof result.spaceComplexity !== "string"
    || stringArrayFields.some((field) => !isStringArray(result[field]))) {
    throw new Error("Gemini returned an invalid submission check.");
  }

  if (!result.syntaxValid) {
    const issues = result.syntaxIssues.map((issue) => issue.trim()).filter(Boolean);
    return {
      ok: false,
      code: "syntax_error",
      message: `This ${submission.language} code is not syntactically valid. ${issues.length ? issues.join(" ") : "Please check the syntax."} Please fix the code and retry.`,
    };
  }

  if (!result.matchesProblem) {
    const issue = result.relevanceIssue.trim();
    return {
      ok: false,
      code: "wrong_problem",
      message: `This code does not appear to be an appropriate solution for the given problem. ${issue || "Please check that the code matches the problem."} Please check the problem and code, then retry.`,
    };
  }

  const codeLineCount = submission.code.split("\n").length;
  return {
    ok: true,
    analysis: {
      ...result,
      keyCodeLines: normalizeKeyCodeLines(result.keyCodeLines, codeLineCount),
    },
  };
}

export async function analyzeSubmission(submission) {
  const checkPrompt = await readFile(new URL("../../prompts/submission-check.md", import.meta.url), "utf8");
  const client = createGeminiClient(
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_MODEL_CHECK
      || process.env.GEMINI_MODEL_PLAN
      || appConfig.llm.model,
  );
  const prompt = `${checkPrompt}\n\nSUBMISSION:\n<problem>\n${submission.problem}\n</problem>\n<language>${submission.language}</language>\n<code>\n${submission.code}\n</code>`;
  let validationError = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const correction = validationError
      ? `\n\nCORRECTION REQUIRED: ${validationError} Return all required JSON fields, with arrays for syntaxIssues, assumptions, likelyEdgeCases, likelyConstraintTwists, recommendedQuestionFocus, and keyCodeLines.`
      : "";
    const result = await client.generateJson({
      systemInstruction: "You are a strict DSA submission validator. Check syntax and problem relevance, then analyze the approach. Return only JSON matching the supplied schema.",
      prompt: prompt + correction,
      schema: submissionCheckSchema,
      temperature: 0,
    });

    try {
      return decideSubmissionCheck(result, submission);
    } catch (error) {
      validationError = error instanceof Error ? error.message : String(error);
    }
  }

  throw new Error(validationError || "Gemini returned an invalid submission check.");
}
