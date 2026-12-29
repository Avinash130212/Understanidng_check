import { toPublicQuestion } from "./interview-plan.js";

const originRetryMessage = "This answer reads like it may have been generated or copied rather than explained in your own words. Please try again and refer to the specific lines of your submitted code.";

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

export async function submitAnswer(session, answer, checkNeedsFollowUp, checkAnswerOrigin = null) {
  const question = session.plan.interviewQuestions[session.currentQuestionIndex];
  const transcriptEntry = session.answers.at(-1);
  const answeringFollowUp = transcriptEntry?.questionId === question.id
    && transcriptEntry.followUpAsked
    && transcriptEntry.followUpAnswer === null;

  let aiSuspected = false;
  if (checkAnswerOrigin) {
    const origin = await checkAnswerOrigin({
      submission: session.submission,
      question: toPublicQuestion(question),
      answer,
    });

    if (origin?.flagged === true) {
      const retries = session.answerRetries || (session.answerRetries = {});
      if ((retries[question.id] || 0) < 1) {
        retries[question.id] = 1;
        return { retry: { message: originRetryMessage } };
      }
      // Metadata only: a repeated flag never changes a rubric score.
      aiSuspected = true;
    }
  }

  if (answeringFollowUp) {
    transcriptEntry.followUpAnswer = answer;
    if (aiSuspected) transcriptEntry.aiSuspected = true;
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
      ...(aiSuspected ? { aiSuspected: true } : {}),
    });

    if (needsFollowUp) {
      return { followUp: followUpResult.followUp?.trim() || fallbackFollowUp(question) };
    }
  }

  session.currentQuestionIndex += 1;
  const nextQuestion = session.plan.interviewQuestions[session.currentQuestionIndex];
  return nextQuestion ? { next: toPublicQuestion(nextQuestion) } : { done: true };
}
