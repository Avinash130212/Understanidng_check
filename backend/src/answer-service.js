import { toPublicQuestion } from "./interview-plan.js";

function fallbackFollowUp(question) {
  switch (question.type) {
    case "edge":
      return "Walk me through your code step by step on that input.";
    case "code":
      return "Which line or condition makes that behavior happen?";
    case "approach":
      return "What makes that approach necessary here, and how does your code implement it?";
    case "twist":
      return "Which assumption in your code would be affected first, and why?";
    default:
      return "Can you explain that reasoning in more detail?";
  }
}

export async function submitAnswer(session, answer, checkNeedsFollowUp) {
  const question = session.plan.interviewQuestions[session.currentQuestionIndex];
  const transcriptEntry = session.answers.at(-1);

  if (transcriptEntry?.questionId === question.id && transcriptEntry.followUpAsked && transcriptEntry.followUpAnswer === null) {
    transcriptEntry.followUpAnswer = answer;
  } else {
    const followUpResult = await checkNeedsFollowUp({
      submission: session.submission,
      question: toPublicQuestion(question),
      answer,
    });
    const needsFollowUp = followUpResult?.needsFollowUp === true;

    session.answers.push({
      questionId: question.id,
      answer,
      followUpAnswer: null,
      followUpAsked: needsFollowUp,
    });

    if (needsFollowUp) {
      return { followUp: followUpResult.followUp?.trim() || fallbackFollowUp(question) };
    }
  }

  session.currentQuestionIndex += 1;
  const nextQuestion = session.plan.interviewQuestions[session.currentQuestionIndex];
  return nextQuestion ? { next: toPublicQuestion(nextQuestion) } : { done: true };
}
