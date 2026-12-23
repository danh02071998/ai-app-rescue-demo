// FIX: Path=/ sends the session to every page. Secure is added in production.
export function sessionCookie(name, sessionId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${sessionId}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}
