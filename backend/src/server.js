import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { appConfig } from "../../config/app-config.js";
import { submitAnswer } from "./answer-service.js";
import { checkNeedsFollowUp } from "./follow-up.js";
import { generateInterviewPlan, toPublicQuestion } from "./interview-plan.js";
import { appendReport } from "./report-store.js";
import { getSession, saveSession } from "./session-store.js";
import { analyzeSubmission } from "./submission-check.js";
import { validateInterviewAnswer, validateInterviewStart } from "./validation.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);
const reportsFilePath = fileURLToPath(new URL("../data/reports.jsonl", import.meta.url));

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

  let check;
  try {
    check = await analyzeSubmission(validation.value);
  } catch (error) {
    console.error("Submission check failed:", error.message);
    return response.status(503).json({
      error: "Unable to check the submitted code right now. Please retry.",
    });
  }

  if (!check.ok) {
    return response.status(422).json({ error: check.message, code: check.code });
  }

  try {
    const plan = await generateInterviewPlan(validation.value, check.analysis);
    const session = {
      id: randomUUID(),
      submission: validation.value,
      analysis: check.analysis,
      plan,
      answers: [],
      currentQuestionIndex: 0,
    };
    saveSession(session);

    return response.status(201).json({
      sessionId: session.id,
      question: toPublicQuestion(plan.interviewQuestions[0]),
      totalQuestions: plan.interviewQuestions.length,
    });
  } catch (error) {
    console.error("Interview-plan generation failed:", error.message);
    return response.status(503).json({
      error: "Unable to prepare the interview right now. Check the Gemini API key and try again.",
    });
  }
});

app.post("/api/v1/interviews/:id/answers", async (request, response) => {
  const session = getSession(request.params.id);
  if (!session) {
    return response.status(404).json({ error: "session expired, start again" });
  }

  const validation = validateInterviewAnswer(request.body);
  if (!validation.ok) {
    return response.status(400).json({ error: validation.error });
  }

  try {
    return response.json(await submitAnswer(session, validation.value, checkNeedsFollowUp));
  } catch (error) {
    console.error("Follow-up check failed:", error.message);
    return response.status(503).json({
      error: "Unable to review that answer right now. Please retry.",
    });
  }
});

app.post("/api/v1/interviews/:id/report", async (request, response) => {
  const session = getSession(request.params.id);
  if (!session) {
    return response.status(404).json({ error: "session expired, start again" });
  }

  const questionId = typeof request.body?.questionId === "string" ? request.body.questionId : "";
  const note = typeof request.body?.note === "string" ? request.body.note.trim() : "";
  const questionExists = session.plan.interviewQuestions.some((question) => question.id === questionId);
  if (!questionExists) {
    return response.status(400).json({ error: "Choose a question from this interview." });
  }

  const report = { sessionId: session.id, questionId, note };
  try {
    await appendReport(reportsFilePath, report);
    console.log("Question report:", report);
    return response.status(201).json({ reported: true });
  } catch (error) {
    console.error("Question report failed:", error.message);
    return response.status(503).json({ error: "Unable to save the report right now." });
  }
});

export const server = app.listen(port, () => {
  console.log(`Understanding Check backend listening on http://localhost:${port}`);
});
