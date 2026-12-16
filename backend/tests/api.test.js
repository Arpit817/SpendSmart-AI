const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { resolveAuth, requireAuth, getJwtSecret } = require("../src/middleware/authMiddleware");
const { getBudgetRecommendations } = require("../src/services/financialEngine");

test("getBudgetRecommendations handles zero income without NaN or Infinity", () => {
  const recs = getBudgetRecommendations(0, { rent: 10000, emi: 5000 });
  assert.equal(recs.length, 1);
  assert.ok(!recs[0].includes("NaN") && !recs[0].includes("Infinity"));
});

test("resolveAuth overrides client-supplied sessionId with JWT sessionId (prevents IDOR)", () => {
  const token = jwt.sign(
    { userId: "u1", sessionId: "usr_real_owner", email: "a@b.com", name: "Alice" },
    getJwtSecret(),
    { expiresIn: "1h" }
  );

  const req = {
    headers: { authorization: `Bearer ${token}` },
    body: { sessionId: "usr_victim" },
    query: { sessionId: "usr_victim" },
    params: { sessionId: "usr_victim" },
  };
  let nextCalled = false;
  resolveAuth(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.body.sessionId, "usr_real_owner");
  assert.equal(req.query.sessionId, "usr_real_owner");
  assert.equal(req.params.sessionId, "usr_real_owner");
});

test("requireAuth rejects missing or invalid tokens with 401", () => {
  const req = { headers: {} };
  let statusCode = null;
  let body = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  };

  requireAuth(req, res, () => {});
  assert.equal(statusCode, 401);
  assert.equal(body.success, false);
});
