import { useEffect, useState } from "react";
import { gradeInterview, reportQuestion, submitInterviewAnswer } from "../api.js";
import { VerdictPage } from "./VerdictPage.jsx";

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem("understanding-check-session"));
  } catch {
    return null;
  }
}

function saveGrade(grade) {
  try {
    const stored = readSession();
    if (stored) sessionStorage.setItem("understanding-check-session", JSON.stringify({ ...stored, grade }));
  } catch {
    // Storage may be unavailable; the in-memory grade still renders.
  }
}

function CodeReview({ code, codeLines }) {
  const [start, end] = codeLines || [];
  return <div className="submitted-code" aria-label="Submitted code">
    {code.split("\n").map((line, index) => {
      const lineNumber = index + 1;
      const highlighted = start && lineNumber >= start && lineNumber <= end;
      return <code className={highlighted ? "highlighted-code-line" : ""} key={`${lineNumber}-${line}`}><span className="line-number">{lineNumber}</span><span>{line || " "}</span></code>;
    })}
  </div>;
}

export function InterviewPage({ navigate }) {
  const [session] = useState(readSession);
  const [question, setQuestion] = useState(() => readSession()?.question);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [grade, setGrade] = useState(() => readSession()?.grade || null);
  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportNote, setReportNote] = useState("");
  const [reportNotice, setReportNotice] = useState("");

  useEffect(() => { if (!session || (!question && !grade)) navigate("/"); }, [grade, navigate, question, session]);

  async function requestGrade() {
    setGrading(true);
    setGradeError("");
    try {
      const result = await gradeInterview(session.sessionId);
      setGrade(result);
      saveGrade(result);
    } catch (error) {
      setGradeError(error.message);
    } finally {
      setGrading(false);
    }
  }

  if (grade) {
    return <VerdictPage grade={grade} session={session} onRestart={() => navigate("/")} />;
  }

  if (!session || !question) return null;

  async function sendAnswer(event) {
    event?.preventDefault();
    if (!answer.trim()) { setNotice("Write an answer before continuing to the next question."); return; }

    setLoading(true);
    setNotice("");
    try {
      const result = await submitInterviewAnswer(session.sessionId, answer);
      setAnswer("");
      if (result.followUp) {
        setFollowUp(result.followUp);
      } else if (result.next) {
        setQuestion(result.next);
        setQuestionIndex((index) => index + 1);
        setFollowUp("");
        setReportOpen(false);
      } else if (result.done) {
        setDone(true);
        await requestGrade();
      }
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function sendReport(event) {
    event.preventDefault();
    setReportNotice("");
    try {
      await reportQuestion(session.sessionId, question.id, reportNote);
      setReportNote("");
      setReportOpen(false);
      setReportNotice("Thanks — the question was reported.");
    } catch (error) {
      setReportNotice(error.message);
    }
  }

  if (done) {
    return <section className="complete-state">
      <p>Interview complete</p>
      <h1>{grading ? "Grading your answers…" : gradeError ? "Grading did not finish." : "Preparing your verdict…"}</h1>
      <p>{grading ? "Scoring each answer against the rubric and pulling evidence quotes from your responses." : gradeError || "This usually takes a few seconds."}</p>
      {gradeError && <div className="form-notice complete-retry" role="status">
        <p>{gradeError}</p>
        <button type="button" onClick={requestGrade} disabled={grading}>{grading ? "Retrying…" : "Retry grading"}</button>
      </div>}
      {!grading && <button className="secondary-button" type="button" onClick={() => navigate("/")}>Start another interview</button>}
    </section>;
  }

  return <section className="interview-section" aria-labelledby="interview-title">
    <div className="interview-heading"><div><p>Code-specific interview</p><h1 id="interview-title">One question at a time</h1></div><span>Question {questionIndex + 1} of {session.totalQuestions}</span></div>
    <div className="submitted-problem"><span>Reviewing</span><div><p>{session.submission.problem}</p><small>{session.submission.language} solution</small></div></div>
    <CodeReview code={session.submission.code} codeLines={question.codeLines} />
    <div className="review-thread"><div className="thread-marker" aria-hidden="true">?</div><div><p className="thread-label">{followUp ? "Follow-up" : question.type}</p><p className="interviewer-question">{followUp || question.text}</p></div></div>
    <form className="answer-form" onSubmit={sendAnswer}><label htmlFor="answer">Your answer<textarea id="answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain your reasoning in your own words." rows="5" maxLength="4000" disabled={loading} /></label><div className="form-footer"><button type="submit" disabled={loading}>{loading ? "Checking…" : followUp ? "Continue" : "Continue"}</button><button className="secondary-button" type="button" onClick={() => setReportOpen((open) => !open)}>This question seems wrong</button></div>{notice && <div className="form-notice" role="status"><p>{notice}</p><button className="secondary-button" type="button" onClick={sendAnswer} disabled={loading}>Retry answer</button></div>}</form>
    {reportOpen && <form className="report-form" onSubmit={sendReport}><label htmlFor="report-note">What seems wrong? (optional)<textarea id="report-note" value={reportNote} onChange={(event) => setReportNote(event.target.value)} rows="3" /></label><div className="form-footer"><button type="submit">Send report</button></div></form>}
    {reportNotice && <p className="form-notice" role="status">{reportNotice}</p>}
  </section>;
}
