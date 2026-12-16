/**
 * Budget.js — Mongoose schema for monthly category budget limits
 */

const mongoose = require("mongoose");

const BudgetSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    limits: {
      rent: { type: Number, default: 0, min: 0 },
      food: { type: Number, default: 0, min: 0 },
      travel: { type: Number, default: 0, min: 0 },
      shopping: { type: Number, default: 0, min: 0 },
      bills: { type: Number, default: 0, min: 0 },
      emi: { type: Number, default: 0, min: 0 },
      others: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Budget", BudgetSchema);
