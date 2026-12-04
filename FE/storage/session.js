const key = "jlptpass.session";

export function readSession() {
  try {
    const auth = JSON.parse(sessionStorage.getItem(key));
    if (typeof auth?.token === "string" && typeof auth.username === "string" &&
        Number.isFinite(auth.expiresAt) && auth.expiresAt > Date.now()) return auth;
    writeSession(null);
  } catch {
    writeSession(null);
  }
  return null;
}

export function writeSession(auth) {
  try {
    if (!auth) {
      sessionStorage.removeItem(key);
      return;
    }
    const { token, username, expiresAt } = auth;
    sessionStorage.setItem(key, JSON.stringify({ token, username, expiresAt }));
  } catch {
    // The session can still be used in memory when browser storage is unavailable.
  }
}
