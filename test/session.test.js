const test = require("node:test");
const assert = require("node:assert/strict");

const {
  COOKIE_NAME,
  createSessionToken,
  parseCookies,
  serializeSessionCookie,
  verifySessionToken
} = require("../lib/session");

test("creates and verifies signed reviewer sessions", () => {
  const token = createSessionToken("test-secret", "reviewer-id");
  assert.equal(verifySessionToken(token, "test-secret"), "reviewer-id");
  assert.equal(verifySessionToken(token, "different-secret"), null);
});

test("rejects a modified signed session", () => {
  const token = createSessionToken("test-secret", "reviewer-id");
  assert.equal(verifySessionToken(`${token}changed`, "test-secret"), null);
});

test("serializes a secure private-session cookie", () => {
  const cookie = serializeSessionCookie("signed-token", true);
  assert.match(cookie, new RegExp(`^${COOKIE_NAME}=`));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/);
});

test("parses cookies without leaking malformed values", () => {
  assert.deepEqual(parseCookies("alpha=one; beta=two"), { alpha: "one", beta: "two" });
});
