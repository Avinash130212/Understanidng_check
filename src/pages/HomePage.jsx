import { useState } from "react";
import { normalizePastedCode } from "../../shared/normalize-code.js";
import { startInterview } from "../api.js";

const editorLineNumbers = Array.from({ length: 12 }, (_, index) => index + 1);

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

export function HomePage({ navigate }) {
  const [problem, setProblem] = useState("");
  const [language, setLanguage] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleStart(event) {
    event.preventDefault();
    const normalizedCode = normalizePastedCode(code);
    if (!problem.trim() || !language || !normalizedCode.trim()) {
      setNotice("Add the problem, choose a language, and paste your accepted code before starting the interview.");
      return;
    }

    if (normalizedCode !== code) setCode(normalizedCode);

    setLoading(true);
    setNotice("");
    try {
      const result = await startInterview({ problem, language, code: normalizedCode });
      sessionStorage.setItem("understanding-check-session", JSON.stringify({
        sessionId: result.sessionId,
        totalQuestions: result.totalQuestions,
        question: result.question,
        submission: { problem, language, code: normalizedCode },
      }));
      navigate("/interview");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCodeKeyDown(event) {
    if (event.key !== "Tab") return;
    event.preventDefault();
    const textarea = event.currentTarget;
    const { selectionStart, selectionEnd } = textarea;
    setCode(`${code.slice(0, selectionStart)}  ${code.slice(selectionEnd)}`);
    requestAnimationFrame(() => {
      textarea.selectionStart = selectionStart + 2;
      textarea.selectionEnd = selectionStart + 2;
    });
  }

  function handleCodePaste(event) {
    const pasted = event.clipboardData.getData("text");
    const normalized = normalizePastedCode(pasted);
    if (normalized === pasted) return;

    event.preventDefault();
    const textarea = event.currentTarget;
    const { selectionStart, selectionEnd } = textarea;
    const nextCode = `${code.slice(0, selectionStart)}${normalized}${code.slice(selectionEnd)}`;
    setCode(nextCode);
    requestAnimationFrame(() => {
      const cursor = selectionStart + normalized.length;
      textarea.selectionStart = cursor;
      textarea.selectionEnd = cursor;
    });
  }

  return <>
    <div className="hero-layout" id="top"><section className="intro-copy" aria-labelledby="app-title"><h1 id="app-title">Solved it. But do you understand it?</h1><p>Paste a problem you solved and your accepted code. You&apos;ll be interviewed on it, then told whether you understood the solution or memorized it.</p><a className="hero-cta" href="#setup">Start the interview</a></section><HeroCodeReview /></div>
    <section className="setup-section" id="setup" aria-labelledby="start-title"><div className="section-heading"><p>Start with work you have already solved</p><h2 id="start-title">Paste your problem and solution</h2></div>
      <form className="setup-form" onSubmit={handleStart}>
        <label htmlFor="problem">Problem statement or title<textarea id="problem" value={problem} onChange={(event) => setProblem(event.target.value)} aria-describedby="problem-help" placeholder="Prefer the complete problem statement. A standard problem title also works." rows="5" /></label><p className="field-help" id="problem-help">Include constraints, input/output details, and examples whenever possible.</p>
        <label htmlFor="language">Solution language<select id="language" value={language} onChange={(event) => setLanguage(event.target.value)}><option value="">Choose a language</option><option value="C++">C++</option><option value="Python">Python</option><option value="Java">Java</option><option value="JavaScript">JavaScript</option></select></label>
        <label htmlFor="code">Your accepted code<span className="editor-shell"><span className="line-gutter" aria-hidden="true">{editorLineNumbers.map((number) => <span key={number}>{number}</span>)}</span><textarea id="code" value={code} onChange={(event) => setCode(event.target.value)} onKeyDown={handleCodeKeyDown} onPaste={handleCodePaste} placeholder="Paste your C++, Python, Java, or JavaScript solution here. Press Tab to indent." rows="12" spellCheck="false" /></span></label>
        <div className="form-footer"><button type="submit" disabled={loading}>{loading ? "Checking code and preparing questions…" : "Start the interview"}</button><p>Questions are generated from this problem and code.</p></div>{notice && <p className="form-notice" role="status">{notice}</p>}
      </form></section>
  </>;
}
