import { GoogleGenAI } from "@google/genai";
import { appConfig } from "../../../config/app-config.js";

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const transientStatuses = new Set([408, 425, 429, 500, 502, 503, 504]);

export function isTransientGeminiError(error) {
  if (!error) return false;

  const message = error instanceof Error ? error.message : String(error);
  if (/timed out|timeout|aborted|abort/i.test(message)) return false;

  const status = Number(error.status ?? error.code ?? error.response?.status);
  if (transientStatuses.has(status)) return true;

  const statusCode = String(error.status ?? error.code ?? "");
  if (/^(UNAVAILABLE|RESOURCE_EXHAUSTED|INTERNAL|DEADLINE_EXCEEDED)$/i.test(statusCode)) return true;

  return /high demand|service unavailable|temporarily unavailable|overloaded|try again later|resource exhausted|rate.?limit|ECONNRESET|ETIMEDOUT|ECONNREFUSED|fetch failed|socket hang up|network error/i.test(message);
}

export async function retryGeminiRequest(operation, {
  maxRetries = 3,
  retryBaseDelayMs = 600,
  sleep = defaultSleep,
} = {}) {
  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= maxRetries || !isTransientGeminiError(error)) throw error;
      const delayMs = retryBaseDelayMs * (2 ** attempt);
      attempt += 1;
      if (delayMs > 0) await sleep(delayMs);
    }
  }
}

export async function fetchWithTimeout(url, options, {
  fetchFn = fetch,
  timeoutMs = 30_000,
} = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetchFn(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`Gemini request timed out after ${timeoutMs / 1000} seconds.`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function extractGeminiText(response) {
  let text = "";
  try {
    text = typeof response?.text === "string" ? response.text : "";
  } catch {
    // Some SDK responses throw when there is no text part; fall back to candidates.
  }

  if (!text.trim()) {
    const parts = response?.candidates?.[0]?.content?.parts;
    text = Array.isArray(parts) ? parts.map((part) => part?.text || "").join("") : "";
  }

  return text.trim();
}

export function parseGeminiJson(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const jsonText = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(jsonText);
  } catch {
    throw new Error("Gemini returned an invalid interview-plan JSON response.");
  }
}

export function createGeminiClient(
  apiKey = process.env.GEMINI_API_KEY,
  model = appConfig.llm.model,
  requestOptions = {},
) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Add it to backend/.env before enabling Gemini calls.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const timeoutMs = requestOptions.timeoutMs ?? 60_000;
  const maxRetries = requestOptions.maxRetries ?? 3;
  const retryBaseDelayMs = requestOptions.retryBaseDelayMs ?? 600;
  const sleep = typeof requestOptions.sleep === "function" ? requestOptions.sleep : defaultSleep;

  async function generateJson({ systemInstruction, prompt, schema, temperature = 0.2 }) {
    let response;

    try {
      response = await retryGeminiRequest(
        () => ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseJsonSchema: schema,
            temperature,
            httpOptions: {
              timeout: timeoutMs,
              ...(typeof requestOptions.fetchFn === "function" ? { fetch: requestOptions.fetchFn } : {}),
            },
          },
        }),
        { maxRetries, retryBaseDelayMs, sleep },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/timed?\s*out|aborted|abort/i.test(message)) {
        throw new Error(`Gemini request timed out after ${timeoutMs / 1000} seconds.`);
      }
      throw error;
    }

    const text = extractGeminiText(response);
    if (!text) {
      throw new Error("Gemini returned no interview-plan text.");
    }

    return parseGeminiJson(text);
  }

  return {
    provider: appConfig.llm.provider,
    model,
    generateJson,
  };
}
