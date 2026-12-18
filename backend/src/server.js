import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { randomUUID } from "node:crypto";
import { appConfig } from "../../config/app-config.js";
import { generateInterviewPlan } from "./interview-plan.js";
import { saveSession } from "./session-store.js";
import { validateInterviewStart } from "./validation.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/v1/health", (_request, response) => {
  response.json({ status: "ok", provider: appConfig.llm.provider });
});

app.post("/api/v1/interviews", async (request, response) => {
  const validation = validateInterviewStart(request.body);

  if (!validation.ok) {
    return response.status(400).json({ error: validation.error });
  }

  try {
    const plan = await generateInterviewPlan(validation.value);
    const session = { id: randomUUID(), submission: validation.value, plan, answers: [] };
    saveSession(session);

    return response.status(201).json({
      sessionId: session.id,
      question: plan.interviewQuestions[0],
      totalQuestions: plan.interviewQuestions.length,
    });
  } catch (error) {
    console.error("Interview-plan generation failed:", error.message);
    return response.status(503).json({
      error: "Unable to prepare the interview right now. Check the Gemini API key and try again.",
    });
  }
});

app.listen(port, () => {
  console.log(`Understanding Check backend listening on http://localhost:${port}`);
});
