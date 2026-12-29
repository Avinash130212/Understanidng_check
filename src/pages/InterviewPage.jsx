import { useEffect, useRef, useState } from "react";
import { gradeInterview, reportQuestion, submitInterviewAnswer } from "../api.js";
import {
  HANDS_FREE_LISTEN_DELAY_MS,
  HANDS_FREE_SILENCE_MS,
  createDictation,
  createSpeaker,
  joinTranscript,
  micErrorMessage,
} from "../voice.js";
import { VerdictPage } from "./VerdictPage.jsx";

const HANDS_FREE_STORAGE_KEY = "understanding-check-hands-free";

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

function readHandsFree() {
  try {
    return sessionStorage.getItem(HANDS_FREE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function saveHandsFree(enabled) {
  try {
    sessionStorage.setItem(HANDS_FREE_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Storage may be unavailable; the in-memory setting still works.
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
  const [speaker] = useState(() => createSpeaker());
  const [dictation] = useState(() => createDictation());
  const [voiceOn, setVoiceOn] = useState(true);
  const [handsFree, setHandsFree] = useState(readHandsFree);
  const [speaking, setSpeaking] = useState(false);
  const [promptReady, setPromptReady] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [voiceNotice, setVoiceNotice] = useState("");
  const [autoSubmitArmed, setAutoSubmitArmed] = useState(false);
  const [speechRevision, setSpeechRevision] = useState(0);

  const answerRef = useRef("");
  const interimRef = useRef("");
  const loadingRef = useRef(false);
  const handsFreeRef = useRef(handsFree);
  const autoListeningRef = useRef(false);
  const autoListenSuppressedRef = useRef("");
  const autoSubmitArmedRef = useRef(false);

  handsFreeRef.current = handsFree;

  const spokenPrompt = grade || done ? "" : followUp || question?.text || "";

  useEffect(() => { if (!session || (!question && !grade)) navigate("/"); }, [grade, navigate, question, session]);

  function setAnswerValue(next) {
    answerRef.current = next;
    setAnswer(next);
  }

  function setInterimValue(next) {
    interimRef.current = next;
    setInterim(next);
  }

  function disarmAutoSubmit() {
    autoSubmitArmedRef.current = false;
    setAutoSubmitArmed(false);
  }

  function armAutoSubmit() {
    autoSubmitArmedRef.current = true;
    setAutoSubmitArmed(true);
    setSpeechRevision((revision) => revision + 1);
  }

  function settlePendingSpeech({ arm = false } = {}) {
    const pending = interimRef.current.trim();
    if (!pending) return;
    setAnswerValue(joinTranscript(answerRef.current, pending));
    setInterimValue("");
    if (arm && handsFreeRef.current) armAutoSubmit();
  }

  function speakPrompt(text, { force = false } = {}) {
    if (!text) return;
    setPromptReady(false);
    if ((!voiceOn && !force) || !speaker.supported) {
      setSpeaking(false);
      setPromptReady(true);
      return;
    }

    const started = speaker.speak(text, {
      onStart: () => setSpeaking(true),
      onEnd: () => {
        setSpeaking(false);
        setPromptReady(true);
      },
      onError: () => {
        setSpeaking(false);
        setPromptReady(true);
      },
    });

    if (!started) {
      setSpeaking(false);
      setPromptReady(true);
    }
  }

  useEffect(() => {
    if (!spokenPrompt) {
      setSpeaking(false);
      setPromptReady(false);
      return undefined;
    }

    speakPrompt(spokenPrompt);
    return () => {
      speaker.stop();
      setSpeaking(false);
    };
  }, [spokenPrompt, speaker, voiceOn]);

  useEffect(() => {
    if (!handsFree || !promptReady || !spokenPrompt || loading || done || grade || speaking) return undefined;
    if (!dictation.supported || listening) return undefined;
    if (answerRef.current.trim() || interimRef.current.trim()) return undefined;
    if (autoListenSuppressedRef.current === spokenPrompt) return undefined;

    const timer = window.setTimeout(() => {
      if (loadingRef.current || autoSubmitArmedRef.current || dictation.listening) return;
      startListening({ automatic: true });
    }, HANDS_FREE_LISTEN_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [handsFree, promptReady, spokenPrompt, loading, done, grade, speaking, listening, answer, interim, dictation.supported]);

  useEffect(() => {
    if (!handsFree || !autoSubmitArmed || loading || done || grade) return undefined;
    if (!answerRef.current.trim() && !interimRef.current.trim()) return undefined;

    const timer = window.setTimeout(() => {
      if (loadingRef.current || !autoSubmitArmedRef.current) return;
      const spokenRemainder = interimRef.current.trim();
      const answerText = spokenRemainder ? joinTranscript(answerRef.current, spokenRemainder) : answerRef.current;
      if (!answerText.trim()) return;
      disarmAutoSubmit();
      submitAnswerText(answerText);
    }, HANDS_FREE_SILENCE_MS);

    return () => window.clearTimeout(timer);
  }, [handsFree, autoSubmitArmed, speechRevision, loading, done, grade]);

  useEffect(() => () => {
    speaker.stop();
    dictation.stop();
  }, [dictation, speaker]);

  function updateHandsFree(enabled) {
    handsFreeRef.current = enabled;
    setHandsFree(enabled);
    saveHandsFree(enabled);
    autoListenSuppressedRef.current = "";
    if (!enabled) {
      disarmAutoSubmit();
      if (autoListeningRef.current) stopListening();
    }
  }

  function startListening({ automatic = false } = {}) {
    if (!dictation.supported) {
      setVoiceNotice("Voice input is not supported in this browser. Type your answer instead.");
      return;
    }

    autoListenSuppressedRef.current = spokenPrompt;
    autoListeningRef.current = automatic;
    speaker.stop();
    setSpeaking(false);
    setPromptReady(true);
    setVoiceNotice("");
    setInterimValue("");
    let hadError = false;

    const started = dictation.start({
      onStart: () => setListening(true),
      onResult: ({ finalText, interim: interimText }) => {
        setInterimValue(interimText);
        if (finalText) setAnswerValue(joinTranscript(answerRef.current, finalText));
        if (handsFreeRef.current && (finalText.trim() || interimText.trim())) armAutoSubmit();
      },
      onError: (code) => {
        hadError = true;
        setListening(false);
        autoListeningRef.current = false;
        settlePendingSpeech({ arm: false });
        disarmAutoSubmit();
        const message = micErrorMessage(code);
        if (message) setVoiceNotice(message);
      },
      onEnd: () => {
        setListening(false);
        autoListeningRef.current = false;
        if (hadError) return;
        settlePendingSpeech({ arm: true });
        if (handsFreeRef.current && !loadingRef.current && !autoSubmitArmedRef.current) {
          setVoiceNotice("Listening stopped. Press Speak answer to continue.");
        }
      },
    });

    if (!started) {
      autoListeningRef.current = false;
      setListening(false);
      setVoiceNotice("Could not start the microphone. Allow microphone access and try again, or type your answer.");
    }
  }

  function stopListening() {
    dictation.stop();
    setListening(false);
    autoListeningRef.current = false;
    settlePendingSpeech({ arm: false });
    disarmAutoSubmit();
  }

  function handleAnswerChange(event) {
    const next = event.target.value;
    if (handsFreeRef.current && (listening || autoListeningRef.current)) stopListening();
    setAnswerValue(next);
    if (autoSubmitArmedRef.current) disarmAutoSubmit();
  }

  function replayQuestion() {
    if (!spokenPrompt) return;
    if (listening || autoListeningRef.current) stopListening();
    disarmAutoSubmit();
    autoListenSuppressedRef.current = "";
    speakPrompt(spokenPrompt, { force: true });
  }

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

  async function submitAnswerText(explicitAnswer) {
    if (loadingRef.current) return;
    dictation.stop();
    speaker.stop();
    setListening(false);
    setSpeaking(false);
    autoListeningRef.current = false;
    disarmAutoSubmit();

    const spokenRemainder = interimRef.current.trim();
    let answerText = typeof explicitAnswer === "string" ? explicitAnswer : answerRef.current;
    if (typeof explicitAnswer !== "string" && spokenRemainder) answerText = joinTranscript(answerText, spokenRemainder);
    setInterimValue("");
    if (!answerText.trim()) { setNotice("Write an answer before continuing to the next question."); return; }
    setAnswerValue(answerText);

    loadingRef.current = true;
    setLoading(true);
    setNotice("");
    setVoiceNotice("");
    try {
      const result = await submitInterviewAnswer(session.sessionId, answerText);
      autoListenSuppressedRef.current = "";
      if (result.retry) {
        setNotice(result.retry.message || "Please try answering in your own words.");
      } else {
        setAnswerValue("");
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
      }
    } catch (error) {
      setNotice(error.message);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }

  async function sendAnswer(event) {
    event?.preventDefault();
    await submitAnswerText();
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

  const voiceStatus = loading
    ? "Checking your answer…"
    : listening
      ? (handsFree
        ? (interim ? `Listening: ${interim} — pause to submit` : "Listening… pause when you're done")
        : (interim ? `Listening: ${interim}` : "Listening…"))
      : speaking
        ? (handsFree ? "Reading question aloud… then listening" : "Reading question aloud…")
        : handsFree && autoSubmitArmed
          ? "Answer captured — submitting after a pause…"
          : handsFree && promptReady && dictation.supported && !answer.trim()
            ? "Hands-free ready — answer aloud."
            : !dictation.supported
              ? "Voice input is not supported in this browser. Type your answer."
              : "";

  return <section className="interview-section" aria-labelledby="interview-title">
    <div className="interview-heading"><div><p>Code-specific interview</p><h1 id="interview-title">One question at a time</h1></div><span>Question {questionIndex + 1} of {session.totalQuestions}</span></div>
    <div className="submitted-problem"><span>Reviewing</span><div><p>{session.submission.problem}</p><small>{session.submission.language} solution</small></div></div>
    <CodeReview code={session.submission.code} codeLines={question.codeLines} />
    <div className="review-thread"><div className="thread-marker" aria-hidden="true">?</div><div><p className="thread-label">{followUp ? "Follow-up" : question.type}</p><p className="interviewer-question">{followUp || question.text}</p></div></div>
    <form className="answer-form" onSubmit={sendAnswer}>
      <div className="voice-bar" aria-label="Voice controls">
        <button type="button" className={`voice-mic${listening ? " listening" : ""}`} onClick={listening ? stopListening : () => startListening()} disabled={loading || !dictation.supported} aria-pressed={listening}>{listening ? "Stop listening" : "Speak answer"}</button>
        {speaker.supported && <button type="button" className="secondary-button" onClick={replayQuestion} disabled={loading || speaking}>Replay question</button>}
        {speaker.supported && <label className="voice-toggle"><input type="checkbox" checked={voiceOn} onChange={(event) => setVoiceOn(event.target.checked)} disabled={loading} />Read questions aloud</label>}
        {dictation.supported && <label className="voice-toggle" title="After each question is read, the microphone opens automatically. Your spoken answer submits after about 3 seconds of silence."><input type="checkbox" checked={handsFree} onChange={(event) => updateHandsFree(event.target.checked)} disabled={loading} />Hands-free</label>}
        <span className="voice-status" role="status">{voiceStatus}</span>
      </div>
      {voiceNotice && <p className="voice-notice" role="alert">{voiceNotice}</p>}
      <label htmlFor="answer">Your answer<textarea id="answer" value={answer} onChange={handleAnswerChange} placeholder={handsFree ? "Answer aloud — I'll submit after a short pause. You can also type or edit here." : "Explain your reasoning in your own words, or press Speak answer."} rows="5" maxLength="4000" disabled={loading} /></label>
      <div className="form-footer"><button type="submit" disabled={loading}>{loading ? "Checking…" : "Continue"}</button><button className="secondary-button" type="button" onClick={() => setReportOpen((open) => !open)}>This question seems wrong</button></div>
      {notice && <div className="form-notice" role="status"><p>{notice}</p><button className="secondary-button" type="button" onClick={sendAnswer} disabled={loading}>Retry answer</button></div>}
    </form>
    {reportOpen && <form className="report-form" onSubmit={sendReport}><label htmlFor="report-note">What seems wrong? (optional)<textarea id="report-note" value={reportNote} onChange={(event) => setReportNote(event.target.value)} rows="3" /></label><div className="form-footer"><button type="submit">Send report</button></div></form>}
    {reportNotice && <p className="form-notice" role="status">{reportNotice}</p>}
  </section>;
}
