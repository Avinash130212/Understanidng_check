import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const editorLineNumbers = Array.from({ length: 12 }, (_, index) => index + 1);
const mockQuestions = [
  { topic: "The problem", question: "In your own words, what is this problem asking you to solve?" },
  { topic: "Your approach", question: "What is the main idea behind your accepted solution?" },
  { topic: "Edge case", question: "Name one edge case your solution needs to handle. What should happen?" },
  { topic: "Changed constraint", question: "If one important rule or constraint changed, which part of your approach would you reconsider?" },
];

function HeroCodeReview() {
  return <section className="review-demo" aria-label="Example code review annotations">
    <div className="review-demo-header"><span>Example review: two-sum.js</span><span>Illustration only</span></div>
    <div className="demo-code" aria-label="Two Sum code example">
      <code><span className="line-number">1</span><span>function twoSum(nums, target) {'{'}</span></code>
      <code><span className="line-number">2</span><span>  const seen = new Map();</span></code>
      <code><span className="line-number">3</span><span>  for (let i = 0; i &lt; nums.length; i++) {'{'}</span></code>
      <code><span className="line-number">4</span><span>    const need = target - nums[i];</span></code>
      <code className="annotated-line"><span className="line-number">5</span><span>    if (seen.has(need)) return [seen.get(need), i];</span></code>
      <code className="annotated-line"><span className="line-number">6</span><span>    seen.set(nums[i], i);</span></code>
      <code><span className="line-number">7</span><span>  {'}'}</span></code><code><span className="line-number">8</span><span>{'}'}</span></code>
    </div>
    <aside className="review-note note-one">Why use a hash map instead of a second loop?</aside><aside className="review-note note-two">What happens when the array has duplicates?</aside>
  </section>;
}

function HomePage({ navigate }) {
  const [problem, setProblem] = useState(""); const [language, setLanguage] = useState(""); const [code, setCode] = useState(""); const [notice, setNotice] = useState("");
  function handleStart(event) {
    event.preventDefault();
    if (!problem.trim() || !language || !code.trim()) { setNotice("Add the problem, choose a language, and paste your accepted code before starting the interview."); return; }
    sessionStorage.setItem("understanding-check-session", JSON.stringify({ problem, language, code })); navigate("/interview");
  }
  function handleCodeKeyDown(event) {
    if (event.key !== "Tab") return;
    event.preventDefault(); const { selectionStart, selectionEnd } = event.currentTarget;
    setCode(`${code.slice(0, selectionStart)}  ${code.slice(selectionEnd)}`);
    requestAnimationFrame(() => { event.currentTarget.selectionStart = selectionStart + 2; event.currentTarget.selectionEnd = selectionStart + 2; });
  }
  return <><div className="hero-layout" id="top"><section className="intro-copy" aria-labelledby="app-title"><h1 id="app-title">Solved it. But do you understand it?</h1><p>Paste a problem you solved and your accepted code. You&apos;ll be interviewed on it, then told whether you understood the solution or memorized it.</p></section><HeroCodeReview /></div>
    <section className="setup-section" aria-labelledby="start-title"><div className="section-heading"><p>Start with work you have already solved</p><h2 id="start-title">Paste your problem and solution</h2></div>
      <form className="setup-form" onSubmit={handleStart}>
        <label htmlFor="problem">Problem statement or title<textarea id="problem" value={problem} onChange={(event) => setProblem(event.target.value)} aria-describedby="problem-help" placeholder="Prefer the complete problem statement. A standard problem title also works for this prototype." rows="5" /></label><p className="field-help" id="problem-help">For the future AI interview, include the complete statement whenever possible: constraints, input/output details, and examples.</p>
        <label htmlFor="language">Solution language<select id="language" value={language} onChange={(event) => setLanguage(event.target.value)}><option value="">Choose a language</option><option value="C++">C++</option><option value="Python">Python</option><option value="Java">Java</option><option value="JavaScript">JavaScript</option></select></label>
        <label htmlFor="code">Your accepted code<span className="editor-shell"><span className="line-gutter" aria-hidden="true">{editorLineNumbers.map((number) => <span key={number}>{number}</span>)}</span><textarea id="code" value={code} onChange={(event) => setCode(event.target.value)} onKeyDown={handleCodeKeyDown} placeholder="Paste your C++, Python, Java, or JavaScript solution here. Press Tab to indent." rows="12" spellCheck="false" /></span></label>
        <div className="form-footer"><button type="submit">Start the interview</button><p>The prototype uses generic questions; code-specific questions arrive with the Version 1 AI.</p></div>{notice && <p className="form-notice" role="status">{notice}</p>}
      </form></section></>;
}

function InterviewPage({ navigate }) {
  const [session] = useState(() => { try { return JSON.parse(sessionStorage.getItem("understanding-check-session")); } catch { return null; } });
  const [questionIndex, setQuestionIndex] = useState(0); const [answer, setAnswer] = useState(""); const [answers, setAnswers] = useState([]); const [notice, setNotice] = useState("");
  useEffect(() => { if (!session) navigate("/"); }, [navigate, session]);
  if (!session) return null;
  const interviewComplete = answers.length === mockQuestions.length;
  function handleAnswerSubmit(event) {
    event.preventDefault(); if (!answer.trim()) { setNotice("Write an answer before continuing to the next question."); return; }
    setAnswers([...answers, answer.trim()]); setAnswer(""); setNotice(""); if (questionIndex < mockQuestions.length - 1) setQuestionIndex(questionIndex + 1);
  }
  return <section className="interview-section" aria-labelledby="interview-title">{!interviewComplete ? <>
    <div className="interview-heading"><div><p>Prototype interview</p><h1 id="interview-title">One question at a time</h1></div><span>Question {questionIndex + 1} of {mockQuestions.length}</span></div>
    <div className="submitted-problem"><span>Reviewing</span><div><p>{session.problem}</p><small>{session.language} solution</small></div></div><div className="review-thread"><div className="thread-marker" aria-hidden="true">?</div><div><p className="thread-label">{mockQuestions[questionIndex].topic}</p><p className="interviewer-question">{mockQuestions[questionIndex].question}</p></div></div>
    <form className="answer-form" onSubmit={handleAnswerSubmit}><label htmlFor="answer">Your answer<textarea id="answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain your reasoning in your own words." rows="5" /></label><div className="form-footer"><button type="submit">Continue</button><p>This Version 0 interview is generic. It does not yet grade your code.</p></div>{notice && <p className="form-notice" role="status">{notice}</p>}</form>
  </> : <div className="complete-state"><p>Mock interview complete</p><h1 id="interview-title">Your answers are ready for review.</h1><p>You answered {answers.length} questions. The mock verdict page is the next prototype step.</p><button type="button" onClick={() => navigate("/")}>Start another prototype interview</button></div>}</section>;
}

function App() {
  const [route, setRoute] = useState(window.location.pathname);
  const navigate = (path) => { window.history.pushState({}, "", path); setRoute(path); };
  useEffect(() => { const handlePopState = () => setRoute(window.location.pathname); window.addEventListener("popstate", handlePopState); return () => window.removeEventListener("popstate", handlePopState); }, []);
  return <main className="app-shell"><header className="site-header"><a className="wordmark" href="/" onClick={(event) => { event.preventDefault(); navigate("/"); }}>Understanding Check</a></header>{route === "/interview" ? <InterviewPage navigate={navigate} /> : <HomePage navigate={navigate} />}</main>;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
