const defaultTimeoutMs = 120_000;

async function request(path, options, timeoutMs = defaultTimeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response;

  try {
    response = await fetch(path, {
      ...options,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("This request is taking too long. Check that the backend is running, then retry.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(body.error || "Something went wrong. Please retry.");
  }

  return body;
}

export function startInterview(submission, { timeoutMs } = {}) {
  return request("/api/v1/interviews", { method: "POST", body: JSON.stringify(submission) }, timeoutMs);
}

export function submitInterviewAnswer(sessionId, answer) {
  return request(`/api/v1/interviews/${encodeURIComponent(sessionId)}/answers`, {
    method: "POST",
    body: JSON.stringify({ answer }),
  });
}

export function gradeInterview(sessionId) {
  return request(`/api/v1/interviews/${encodeURIComponent(sessionId)}/grade`, {
    method: "POST",
  });
}

export function reportQuestion(sessionId, questionId, note) {
  return request(`/api/v1/interviews/${encodeURIComponent(sessionId)}/report`, {
    method: "POST",
    body: JSON.stringify({ questionId, note }),
  });
}
