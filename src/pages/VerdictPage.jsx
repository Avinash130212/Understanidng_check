const verdictCopy = {
  understood: {
    title: "You understood this solution.",
    summary: "Your answers explained the reasoning behind your own code, not just the outcome.",
  },
  partially_understood: {
    title: "You partially understood this solution.",
    summary: "Some reasoning came through, but parts stayed surface-level or were missing.",
  },
  memorized: {
    title: "This looks memorized.",
    summary: "Your answers mostly stated outcomes without explaining why your code works.",
  },
  not_enough_evidence: {
    title: "Not enough evidence yet.",
    summary: "Too few rubric dimensions could be assessed from this interview to decide.",
  },
};

export function VerdictPage({ grade, session, onRestart }) {
  const copy = verdictCopy[grade.verdict] || verdictCopy.not_enough_evidence;
  const hasScore = grade.assessedWeight > 0;

  return <section className="verdict-section" aria-labelledby="verdict-title">
    <div className="verdict-heading">
      <div>
        <p>Interview graded</p>
        <h1 id="verdict-title">{copy.title}</h1>
        <p className="verdict-summary">{copy.summary}</p>
      </div>
      <div className={`verdict-score verdict-${grade.verdict}`} aria-label={hasScore ? `Weighted score ${grade.scorePercent} percent` : "No score"}>
        <span>{hasScore ? `${grade.scorePercent}%` : "—"}</span>
        <small>{hasScore ? "weighted score" : "not enough signal"}</small>
      </div>
    </div>
    <div className="verdict-context">
      <span>{grade.verdictLabel}</span>
      <p>{session.submission.problem}</p>
    </div>
    <div className="dimension-list">
      {grade.dimensions.map((dimension) => {
        const percent = dimension.assessed ? Math.round((dimension.score / dimension.maxScore) * 100) : 0;
        return <article className={`dimension-card${dimension.assessed ? "" : " dimension-unassessed"}`} key={dimension.key}>
          <header>
            <h2>{dimension.label}</h2>
            <div className="dimension-meta">
              <span>weight {dimension.weight}</span>
              <strong>{dimension.assessed ? `${dimension.score}/${dimension.maxScore}` : "Not assessed"}</strong>
            </div>
          </header>
          {dimension.assessed ? <>
            <div className="score-track" role="img" aria-label={`${dimension.label}: ${dimension.score} out of ${dimension.maxScore}`}>
              <span className={`score-fill score-${dimension.score}`} style={{ width: `${percent}%` }} />
            </div>
            <blockquote>{dimension.evidence}</blockquote>
          </> : null}
          <p className="dimension-reason">{dimension.reason}</p>
        </article>;
      })}
    </div>
    <div className="verdict-actions">
      <button type="button" onClick={onRestart}>Start another interview</button>
      <p>Scores reflect only the dimensions this interview assessed.</p>
    </div>
  </section>;
}
