/**
 * Transaction.js — Mongoose schema for individual income/expense ledger entries
 */

const mongoose = require("mongoose");

const TransactionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, "Amount must be greater than 0"],
    },
    type: {
      type: String,
      enum: ["expense", "income"],
      default: "expense",
    },
    category: {
      type: String,
      enum: ["rent", "food", "travel", "shopping", "bills", "emi", "salary", "others"],
      default: "others",
    },
    date: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 200,
    },
  },
  { timestamps: true }
);

TransactionSchema.index({ sessionId: 1, date: -1 });

module.exports = mongoose.model("Transaction", TransactionSchema);
