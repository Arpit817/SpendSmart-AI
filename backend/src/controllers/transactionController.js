/**
 * transactionController.js — CRUD handlers for the transactions ledger
 */

const Transaction = require("../models/Transaction");

// GET /api/transactions?sessionId=xxx&type=&category=&search=
const getTransactions = async (req, res, next) => {
  try {
    const { sessionId, type, category, search } = req.query;
    const filter = { sessionId };

    if (type && ["expense", "income"].includes(type)) {
      filter.type = type;
    }
    if (category && category !== "all") {
      filter.category = category;
    }
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { note: { $regex: escaped, $options: "i" } },
      ];
    }

    const transactions = await Transaction.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .limit(200)
      .lean();

    let totalExpense = 0;
    let totalIncome = 0;
    for (const tx of transactions) {
      if (tx.type === "income") totalIncome += tx.amount;
      else totalExpense += tx.amount;
    }

    res.status(200).json({
      success: true,
      data: transactions,
      summary: {
        count: transactions.length,
        totalExpense,
        totalIncome,
        net: totalIncome - totalExpense,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/transactions
const addTransaction = async (req, res, next) => {
  try {
    const { sessionId, title, amount, type, category, date, note } = req.body;
    const tx = await Transaction.create({
      sessionId,
      title,
      amount: Number(amount),
      type: type || "expense",
      category: category || "others",
      date: date ? new Date(date) : new Date(),
      note: note || "",
    });

    res.status(201).json({
      success: true,
      message: "Transaction added",
      data: tx,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/transactions/:id?sessionId=xxx
const deleteTransaction = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { sessionId } = req.query;

    const deleted = await Transaction.findOneAndDelete({ _id: id, sessionId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    res.status(200).json({
      success: true,
      message: "Transaction deleted",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getTransactions, addTransaction, deleteTransaction };
