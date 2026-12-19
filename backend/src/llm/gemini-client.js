import { GoogleGenAI } from "@google/genai";
import { appConfig } from "../../../config/app-config.js";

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

  async function generateJson({ systemInstruction, prompt, schema, temperature = 0.2 }) {
    let response;

    try {
      response = await ai.models.generateContent({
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
      });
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
