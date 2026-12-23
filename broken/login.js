// BUG: no Path attribute. The browser scopes the cookie to /auth (the folder
// of the URL that set it), so it is never sent to "/" and login appears to loop.
export function sessionCookie(name, sessionId) {
  return `${name}=${sessionId}; HttpOnly; SameSite=Lax`;
}
