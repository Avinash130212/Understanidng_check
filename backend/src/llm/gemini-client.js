import { appConfig } from "../../../config/app-config.js";

export function createGeminiClient(apiKey = process.env.GEMINI_API_KEY) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing. Add it to backend/.env before enabling Gemini calls.");
  }

  async function generateJson({ systemInstruction, prompt, schema }) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${appConfig.llm.model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: schema,
            temperature: 0.2,
          },
        }),
      },
    );

    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Gemini request failed (${response.status}): ${details.slice(0, 300)}`);
    }

    const body = await response.json();
    const text = body.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");

    if (!text) {
      throw new Error("Gemini returned no interview-plan text.");
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new Error("Gemini returned an invalid interview-plan JSON response.");
    }
  }

  return {
    provider: appConfig.llm.provider,
    model: appConfig.llm.model,
    generateJson,
  };
}
