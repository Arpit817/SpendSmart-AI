/**
 * budgetController.js — Monthly category budgets aggregated against actual Transactions
 */

const Budget = require("../models/Budget");
const Transaction = require("../models/Transaction");
const User = require("../models/User");

const CATEGORIES = ["rent", "food", "travel", "shopping", "bills", "emi", "others"];

// GET /api/budgets?sessionId=xxx
const getBudgets = async (req, res, next) => {
  try {
    const { sessionId } = req.query;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [budgetDoc, userDoc, agg] = await Promise.all([
      Budget.findOne({ sessionId }).lean(),
      User.findOne({ sessionId }).lean(),
      Transaction.aggregate([
        {
          $match: {
            sessionId,
            type: "expense",
            date: { $gte: monthStart, $lt: nextMonthStart },
          },
        },
        {
          $group: {
            _id: "$category",
            spent: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const spentByCat = {};
    for (const row of agg) {
      spentByCat[row._id] = row.spent;
    }

    const limits = budgetDoc?.limits || {};
    let totalLimit = 0;
    let totalSpent = 0;

    const categories = CATEGORIES.map((cat) => {
      const limit = Number(limits[cat] || 0);
      const spent = Number(spentByCat[cat] || 0);
      totalLimit += limit;
      totalSpent += spent;

      const percentUsed = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      let status = "safe";
      if (limit > 0 && spent > limit) status = "over";
      else if (limit > 0 && percentUsed >= 80) status = "warning";

      return {
        category: cat,
        limit,
        spent,
        remaining: Math.max(0, limit - spent),
        percentUsed,
        status,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        month: monthStart.toISOString().slice(0, 7),
        totalLimit,
        totalSpent,
        totalRemaining: Math.max(0, totalLimit - totalSpent),
        categories,
        savingsGoal: userDoc?.savingsGoal || { targetAmount: 0, targetMonths: 12, description: "" },
        income: userDoc?.income || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/budgets
const upsertBudgets = async (req, res, next) => {
  try {
    const { sessionId, limits = {} } = req.body;
    const cleanLimits = {};
    for (const cat of CATEGORIES) {
      const val = Number(limits[cat] || 0);
      cleanLimits[cat] = Number.isFinite(val) && val >= 0 ? val : 0;
    }

    const budget = await Budget.findOneAndUpdate(
      { sessionId },
      { $set: { limits: cleanLimits } },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: "Monthly budgets saved",
      data: budget,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getBudgets, upsertBudgets };
