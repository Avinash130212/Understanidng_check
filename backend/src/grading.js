import { appConfig } from "../../config/app-config.js";
import { buildGradingPrompt } from "./grading-prompt.js";
import { createGeminiClient } from "./llm/gemini-client.js";

const dimensionLabels = {
  constraint_twist: "Constraint twists",
  edge_cases: "Edge cases",
  why_this_approach: "Why this approach",
  code_explanation: "Code explanation",
  pattern_recognition: "Pattern recognition",
  time_space_complexity: "Time and space complexity",
  dry_run: "Dry run",
};

const verdictLabels = {
  understood: "Understood",
  partially_understood: "Partially understood",
  memorized: "Likely memorized",
  not_enough_evidence: "Not enough evidence",
};

const dimensionKeys = Object.keys(appConfig.weights);

const gradingSchema = {
  type: "object",
  properties: {
    dimensions: {
      type: "object",
      properties: Object.fromEntries(dimensionKeys.map((key) => [
        key,
        {
          type: "object",
          properties: {
            assessed: { type: "boolean" },
            score: { anyOf: [{ type: "null" }, { type: "integer", enum: [0, 1, 2] }] },
            evidence: { type: "string" },
            reason: { type: "string" },
          },
          required: ["assessed", "score", "evidence", "reason"],
        },
      ])),
      required: dimensionKeys,
    },
  },
  required: ["dimensions"],
};

export function gradeValidationError(result, weights = appConfig.weights) {
  if (!result || typeof result !== "object" || !result.dimensions || typeof result.dimensions !== "object") {
    return "dimensions must be an object";
  }

  for (const key of Object.keys(weights)) {
    const dimension = result.dimensions[key];
    if (!dimension || typeof dimension !== "object") return `dimensions.${key} is missing`;
    if (typeof dimension.assessed !== "boolean") return `dimensions.${key}.assessed must be a boolean`;
    if (typeof dimension.evidence !== "string") return `dimensions.${key}.evidence must be a string`;
    if (typeof dimension.reason !== "string") return `dimensions.${key}.reason must be a string`;

    if (!dimension.assessed) continue;
    if (!Number.isInteger(dimension.score) || dimension.score < 0 || dimension.score > 2) {
      return `dimensions.${key}.score must be 0, 1, or 2 when assessed`;
    }
    if (!dimension.evidence.trim()) {
      return `dimensions.${key}.evidence must quote the learner's answer when assessed`;
    }
  }

  return null;
}

export function evaluateGradingResult(result, config = appConfig) {
  const error = gradeValidationError(result, config.weights);
  if (error) {
    throw new Error(`Gemini returned an invalid grading result: ${error}`);
  }

  let assessedWeight = 0;
  let weightedScore = 0;

  const dimensions = Object.entries(config.weights).map(([key, weight]) => {
    const raw = result.dimensions[key];
    const assessed = raw.assessed;
    const score = assessed ? raw.score : null;

    if (assessed) {
      assessedWeight += weight;
      weightedScore += score * weight;
    }

    return {
      key,
      label: dimensionLabels[key] || key,
      weight,
      assessed,
      score,
      maxScore: 2,
      evidence: assessed ? raw.evidence.trim() : "",
      reason: raw.reason.trim() || (assessed ? "" : "Not assessed for this interview."),
    };
  });

  const maxWeightedScore = assessedWeight * 2;
  const rawScorePercent = assessedWeight === 0
    ? 0
    : Math.round((weightedScore / maxWeightedScore) * 100);

  // Cap only when neither high-weight robustness dimension scores 2 and at
  // least one of them scores 0. Unassessed dimensions never score 2 or 0.
  const dimensionByKey = Object.fromEntries(dimensions.map((item) => [item.key, item]));
  const constraintTwistScore = dimensionByKey.constraint_twist.score;
  const edgeCasesScore = dimensionByKey.edge_cases.score;
  const neitherScoresTwo = constraintTwistScore !== 2 && edgeCasesScore !== 2;
  const atLeastOneScoresZero = constraintTwistScore === 0 || edgeCasesScore === 0;
  const scoreCapApplied = neitherScoresTwo && atLeastOneScoresZero;
  const scorePercent = scoreCapApplied
    ? Math.min(rawScorePercent, config.thresholds.partiallyUnderstoodPercent - 1)
    : rawScorePercent;

  let verdict;
  if (assessedWeight === 0) {
    verdict = "not_enough_evidence";
  } else if (scorePercent >= config.thresholds.understoodPercent) {
    verdict = "understood";
  } else if (scorePercent >= config.thresholds.partiallyUnderstoodPercent) {
    verdict = "partially_understood";
  } else {
    verdict = "memorized";
  }

  return {
    verdict,
    verdictLabel: verdictLabels[verdict],
    scorePercent,
    rawScorePercent,
    scoreCapApplied,
    weightedScore,
    maxWeightedScore,
    assessedWeight,
    dimensions,
  };
}

export function createGrader(client) {
  return async function gradeInterview(input) {
    const prompt = await buildGradingPrompt(input);
    let validationError = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const correction = validationError
        ? `\n\nCORRECTION REQUIRED: ${validationError}. Return every rubric dimension. When a dimension was not assessed, use assessed: false, score: null, evidence: "", and a short reason. When assessed, score must be 0, 1, or 2 and evidence must quote the learner's answer exactly.`
        : "";

      let result;
      try {
        result = await client.generateJson({
          systemInstruction: "You are a strict but fair DSA understanding grader. Grade only the learner's answers. Return only JSON matching the supplied schema.",
          prompt: prompt + correction,
          schema: gradingSchema,
          temperature: 0,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/invalid .*JSON response|returned no .* text/i.test(message) && attempt === 0) {
          validationError = "Previous response was not valid JSON matching the required schema.";
          continue;
        }
        throw error;
      }

      try {
        return evaluateGradingResult(result);
      } catch (error) {
        validationError = error.message.replace(/^Gemini returned an invalid grading result: /, "");
      }
    }

    throw new Error(`Gemini returned an invalid grading result: ${validationError}`);
  };
}

export async function gradeInterview(input) {
  const client = createGeminiClient(
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_MODEL_GRADE || appConfig.llm.model,
    {
      timeoutMs: 45_000,
      maxRetries: 5,
      retryBaseDelayMs: 500,
    },
  );
  return createGrader(client)(input);
}
