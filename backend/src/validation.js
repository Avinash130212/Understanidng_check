import { appConfig } from "../../config/app-config.js";

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateInterviewStart(payload) {
  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "Send a JSON object with problem, language, and code." };
  }

  if (!nonEmptyString(payload.problem)) {
    return { ok: false, error: "Provide the problem statement or title." };
  }

  if (!appConfig.supportedLanguages.includes(payload.language)) {
    return { ok: false, error: "Choose C++, Python, Java, or JavaScript." };
  }

  if (!nonEmptyString(payload.code)) {
    return { ok: false, error: "Provide the accepted solution code." };
  }

  if (payload.problem.length > appConfig.limits.maxProblemCharacters) {
    return { ok: false, error: "The problem statement is too long for this prototype." };
  }

  if (payload.code.length > appConfig.limits.maxCodeCharacters) {
    return { ok: false, error: "The code is too long for this prototype." };
  }

  return { ok: true, value: { problem: payload.problem.trim(), language: payload.language, code: payload.code.trim() } };
}
