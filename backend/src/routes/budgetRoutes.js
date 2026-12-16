/**
 * budgetRoutes.js — Routes for monthly budgets & goal tracking
 */

const express = require("express");
const router = express.Router();
const { query, body } = require("express-validator");
const { getBudgets, upsertBudgets } = require("../controllers/budgetController");
const { validate } = require("../middleware/errorHandler");

router.get(
  "/",
  [query("sessionId").notEmpty().withMessage("sessionId is required")],
  validate,
  getBudgets
);

router.put(
  "/",
  [
    body("sessionId").notEmpty().withMessage("sessionId is required"),
    body("limits").isObject().withMessage("limits object is required"),
    body("limits.rent").optional().isFloat({ min: 0, max: 100000000 }),
    body("limits.food").optional().isFloat({ min: 0, max: 100000000 }),
    body("limits.travel").optional().isFloat({ min: 0, max: 100000000 }),
    body("limits.shopping").optional().isFloat({ min: 0, max: 100000000 }),
    body("limits.bills").optional().isFloat({ min: 0, max: 100000000 }),
    body("limits.emi").optional().isFloat({ min: 0, max: 100000000 }),
    body("limits.others").optional().isFloat({ min: 0, max: 100000000 }),
  ],
  validate,
  upsertBudgets
);

module.exports = router;
