import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Missing GEMINI_API_KEY. Set it in backend/.env.");
  process.exit(1);
}

const model = process.env.GEMINI_MODEL
  || process.env.GEMINI_MODEL_PLAN
  || "gemini-3.5-flash-lite";
const ai = new GoogleGenAI({ apiKey });

async function main() {
  try {
    const response = await ai.models.generateContent({
      model,
      contents: "Explain the two-pointer technique in DSA in 3 sentences.",
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Empty response from model.");
    }

    console.log(text);
    console.log(`\nGemini API is working! (model: ${model})`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Gemini API test failed:", message);
    process.exit(1);
  }
}

await main();
