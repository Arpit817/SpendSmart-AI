/**
 * authController.js — Register, Login, Demo Login, and Current User
 */

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const Budget = require("../models/Budget");
const { getJwtSecret } = require("../middleware/authMiddleware");

const signToken = (user) =>
  jwt.sign(
    {
      userId: user._id.toString(),
      sessionId: user.sessionId,
      email: user.email || null,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );

const sanitizeUser = (user) => ({
  id: user._id,
  sessionId: user.sessionId,
  name: user.name,
  email: user.email || null,
  income: user.income,
  expenses: user.expenses,
  savingsGoal: user.savingsGoal,
  language: user.language,
});

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      sessionId: `usr_${uuidv4()}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      income: 0,
    });

    const hasBudget = await Budget.findOne({ sessionId: demoSessionId });
    if (!hasBudget) {
      await Budget.create({
        sessionId: demoSessionId,
        limits: { rent: 26000, food: 10000, travel: 5000, shopping: 6000, bills: 7000, emi: 7500, others: 4000 },
      });
    }

    const token = signToken(user);
    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: { token, user: sanitizeUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
    if (!user || !user.passwordHash) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    const token = signToken(user);
    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: { token, user: sanitizeUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/auth/demo
const demoLogin = async (req, res, next) => {
  try {
    const demoSessionId = "demo_spendsmart_user";
    let user = await User.findOne({ sessionId: demoSessionId });

    if (!user) {
      user = await User.create({
        sessionId: demoSessionId,
        name: "Aarav (Demo)",
        email: "demo@spendsmart.ai",
        income: 85000,
        expenses: {
          rent: 25000,
          food: 9000,
          travel: 4500,
          shopping: 5000,
          bills: 6500,
          emi: 7000,
          others: 3500,
        },
        savingsGoal: {
          targetAmount: 300000,
          targetMonths: 18,
          description: "Emergency fund + travel",
        },
        language: "en",
      });
    }

    const txCount = await Transaction.countDocuments({ sessionId: demoSessionId });
    if (txCount === 0) {
      const now = Date.now();
      await Transaction.insertMany([
        { sessionId: demoSessionId, title: "Monthly Salary Credit", amount: 85000, type: "income", category: "salary", date: new Date(now - 86400000 * 10), note: "NEFT" },
        { sessionId: demoSessionId, title: "Apartment Rent", amount: 25000, type: "expense", category: "rent", date: new Date(now - 86400000 * 8), note: "UPI" },
        { sessionId: demoSessionId, title: "BigBasket Groceries", amount: 4250, type: "expense", category: "food", date: new Date(now - 86400000 * 4), note: "Card" },
        { sessionId: demoSessionId, title: "Electricity & Fiber", amount: 2850, type: "expense", category: "bills", date: new Date(now - 86400000 * 2), note: "Auto-pay" },
      ]);
    }

    const token = signToken(user);
    res.status(200).json({
      success: true,
      message: "Demo session ready",
      data: { token, user: sanitizeUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.status(200).json({ success: true, data: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, demoLogin, getMe };
