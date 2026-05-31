const crypto = require("crypto");

const COOKIE_NAME = "echosphere_edu_session";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function createSignature(sessionId, secret) {
  return crypto.createHmac("sha256", secret).update(sessionId).digest("base64url");
}

function createSessionToken(secret, sessionId = crypto.randomUUID()) {
  return `${sessionId}.${createSignature(sessionId, secret)}`;
}

function verifySessionToken(token, secret) {
  if (typeof token !== "string") return null;
  const separator = token.lastIndexOf(".");
  if (separator < 1) return null;

  const sessionId = token.slice(0, separator);
  const suppliedSignature = token.slice(separator + 1);
  const expectedSignature = createSignature(sessionId, secret);

  if (suppliedSignature.length !== expectedSignature.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(suppliedSignature), Buffer.from(expectedSignature))) return null;
  return sessionId;
}

function parseCookies(header = "") {
  return header.split(";").reduce((cookies, part) => {
    const separator = part.indexOf("=");
    if (separator < 1) return cookies;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    cookies[name] = decodeURIComponent(value);
    return cookies;
  }, {});
}

function serializeSessionCookie(token, secure) {
  const attributes = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`
  ];
  if (secure) attributes.push("Secure");
  return attributes.join("; ");
}

function createSessionMiddleware(secret) {
  return function ensureSession(req, res, next) {
    const cookies = parseCookies(req.headers.cookie);
    const currentToken = cookies[COOKIE_NAME];
    let sessionId = verifySessionToken(currentToken, secret);

    if (!sessionId) {
      const newToken = createSessionToken(secret);
      sessionId = verifySessionToken(newToken, secret);
      const isSecure = process.env.NODE_ENV === "production" || req.headers["x-forwarded-proto"] === "https";
      res.setHeader("Set-Cookie", serializeSessionCookie(newToken, isSecure));
    }

    req.sessionId = sessionId;
    next();
  };
}

module.exports = {
  COOKIE_NAME,
  createSessionMiddleware,
  createSessionToken,
  parseCookies,
  serializeSessionCookie,
  verifySessionToken
};
