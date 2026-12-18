const sessions = new Map();

export function saveSession(session) {
  sessions.set(session.id, session);
}

export function getSession(id) {
  return sessions.get(id);
}
