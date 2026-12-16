/**
 * transactionRoutes.js — Routes for transaction ledger CRUD
 */

const express = require("express");
const router = express.Router();
const { body, query, param } = require("express-validator");
const { getTransactions, addTransaction, deleteTransaction } = require("../controllers/transactionController");
const { validate } = require("../middleware/errorHandler");

router.get(
  "/",
  [query("sessionId").notEmpty().withMessage("sessionId is required")],
  validate,
  getTransactions
);

router.post(
  "/",
  [
    body("sessionId").notEmpty().withMessage("sessionId is required"),
    body("title").trim().notEmpty().withMessage("title is required").isLength({ max: 100 }),
    body("amount").isFloat({ gt: 0 }).withMessage("amount must be greater than 0"),
    body("type").optional().isIn(["expense", "income"]),
    body("category").optional().isIn(["rent", "food", "travel", "shopping", "bills", "emi", "salary", "others"]),
    body("date").optional().isISO8601().withMessage("Invalid date format"),
    body("note").optional().isLength({ max: 200 }),
  ],
  validate,
  addTransaction
);

router.delete(
  "/:id",
  [
    param("id").isMongoId().withMessage("Invalid transaction ID"),
    query("sessionId").notEmpty().withMessage("sessionId is required"),
  ],
  validate,
  deleteTransaction
);

module.exports = router;
