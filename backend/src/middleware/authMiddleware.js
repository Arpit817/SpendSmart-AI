/**
 * authMiddleware.js — JWT verification and session scoping
 */

const jwt = require("jsonwebtoken");

const getJwtSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production");
  }
  return "spendsmart_dev_secret_change_in_production";
};

/**
 * If a valid Bearer JWT is present, binds req.auth and overrides any
 * client-supplied sessionId with the token's own sessionId (prevents IDOR).
 */
const resolveAuth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next();
  }

  const token = header.slice(7).trim();
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.auth = decoded;
    if (decoded.sessionId) {
      if (req.body && typeof req.body === "object") req.body.sessionId = decoded.sessionId;
      if (req.query) req.query.sessionId = decoded.sessionId;
      if (req.params && req.params.sessionId) req.params.sessionId = decoded.sessionId;
    }
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid or expired session token" });
  }
};

const requireAuth = (req, res, next) => {
  resolveAuth(req, res, () => {
    if (!req.auth) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }
    next();
  });
};

module.exports = { getJwtSecret, resolveAuth, requireAuth };
