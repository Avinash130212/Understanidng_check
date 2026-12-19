import { toPublicQuestion } from "./interview-plan.js";

function followUpFor(question) {
  return question.type === "edge"
    ? "Walk me through your code step by step on that input."
    : "Why?";
}

export async function submitAnswer(session, answer, checkNeedsFollowUp) {
  const question = session.plan.interviewQuestions[session.currentQuestionIndex];
  const transcriptEntry = session.answers.at(-1);

  if (transcriptEntry?.questionId === question.id && transcriptEntry.followUpAsked && transcriptEntry.followUpAnswer === null) {
    transcriptEntry.followUpAnswer = answer;
  } else {
    const needsFollowUp = await checkNeedsFollowUp({
      submission: session.submission,
      question: toPublicQuestion(question),
      answer,
    });

    session.answers.push({
      questionId: question.id,
      answer,
      followUpAnswer: null,
      followUpAsked: needsFollowUp,
    });

    if (needsFollowUp) {
      return { followUp: followUpFor(question) };
    }
  }

  session.currentQuestionIndex += 1;
  const nextQuestion = session.plan.interviewQuestions[session.currentQuestionIndex];
  return nextQuestion ? { next: toPublicQuestion(nextQuestion) } : { done: true };
}
