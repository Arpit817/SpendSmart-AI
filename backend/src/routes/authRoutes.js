/**
 * authRoutes.js — Routes for user authentication & demo login
 */

const express = require("express");
const router = express.Router();
const { body } = require("express-validator");
const { register, login, demoLogin, getMe } = require("../controllers/authController");
const { requireAuth } = require("../middleware/authMiddleware");
const { validate } = require("../middleware/errorHandler");

router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 50 }),
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  ],
  validate,
  register
);

router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validate,
  login
);

router.post("/demo", demoLogin);
router.get("/me", requireAuth, getMe);

module.exports = router;
