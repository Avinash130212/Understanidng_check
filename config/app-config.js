export const appConfig = {
  llm: {
    provider: "gemini",
    model: "gemini-3.5-flash-lite",
  },
  session: {
    questionsPerSession: 6,
  },
  thresholds: {
    understoodPercent: 75,
    partiallyUnderstoodPercent: 50,
    aiAnswerRetryConfidence: 0.8,
  },
  weights: {
    constraint_twist: 4,
    edge_cases: 4,
    why_this_approach: 3,
    code_explanation: 3,
    pattern_recognition: 2,
    time_space_complexity: 1,
    dry_run: 1,
  },
  supportedLanguages: ["C++", "Python", "Java", "JavaScript"],
  limits: {
    maxProblemCharacters: 20000,
    maxCodeCharacters: 30000,
  },
};
