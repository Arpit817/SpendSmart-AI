-/**
 * server.js — SpendSmart AI Express Application Entry Point
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") }); // loads backend/.env

const express = require("express");
const path = require("path");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const { globalErrorHandler, notFound } = require("./middleware/errorHandler");

// ── Route imports ──────────────────────────────────────────────────────────
const userRoutes = require("./routes/userRoutes");
const analysisRoutes = require("./routes/analysisRoutes");
const chatRoutes = require("./routes/chatRoutes");
const historyRoutes = require("./routes/historyRoutes");
const transactionRoutes = require("./routes/transactionRoutes");
const authRoutes = require("./routes/authRoutes");
const budgetRoutes = require("./routes/budgetRoutes");
const { resolveAuth } = require("./middleware/authMiddleware");


// ── Create Express App ─────────────────────────────────────────────────────
const app = express();

// Database readiness is enforced on /api routes below

// Static files will be registered after security middleware below

// ── Security Headers (Helmet) ──────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for easier local development with external scripts/styles
}));

// ── CORS ───────────────────────────────────────────────────────────────────
const allowedOrigins = [
  process.env.FRONTEND_URL || "http://localhost:3000",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
  "http://localhost:3000",
];
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (e.g. direct API calls, Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || process.env.NODE_ENV === "development") {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// ── HTTP Request Logger ────────────────────────────────────────────────────
if (process.env.NODE_ENV !== "test") {
  app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
}

// ── Body Parsers ───────────────────────────────────────────────────────────
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

// ── Global Rate Limiter ────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 min
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes.",
  },
});
app.use("/api", limiter);

// ── Stricter Rate Limiter for AI chat (cost control) ──────────────────────
const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  message: {
    success: false,
    message: "Chat rate limit reached. Please wait a moment before sending another message.",
  },
});
app.use("/api/chat", chatLimiter);

// ── Health Check ───────────────────────────────────────────────────────────
// Liveness check
app.get("/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    message: "SpendSmart AI API is running 🚀",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    aiProvider: process.env.AI_PROVIDER || "gemini",
    database: dbConnected ? "connected" : "disconnected",
  });
});

// Readiness check (503 if DB unreachable)
app.get("/ready", async (req, res) => {
  try {
    await connectDB();
    return res.status(200).json({ success: true, database: "connected" });
  } catch (err) {
    return res.status(503).json({ success: false, database: "disconnected", message: err.message });
  }
});

// ── Static Files & Frontend Root (after security middleware) ──────────────
app.use(express.static(path.join(__dirname, '../../public')));
const pageLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.PAGE_RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many page requests. Please try again shortly.",
  },
});
app.get('/', pageLimiter, (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});
app.get('/app', pageLimiter, (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/app.html'));
});
app.get('/app/*', pageLimiter, (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/app.html'));
});

// ── API Routes ─────────────────────────────────────────────────────────────
app.get('/login', pageLimiter, (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/login.html'));
});
app.get('/register', pageLimiter, (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/register.html'));
});

app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(503).json({ success: false, message: "Database service unavailable" });
  }
});
app.use("/api/auth", authRoutes);
app.use("/api/user", resolveAuth, userRoutes);
app.use("/api/analysis", resolveAuth, analysisRoutes);
app.use("/api/chat", resolveAuth, chatRoutes);
app.use("/api/history", resolveAuth, historyRoutes);
app.use("/api/transactions", resolveAuth, transactionRoutes);
app.use("/api/budgets", resolveAuth, budgetRoutes);

// ── API Index ──────────────────────────────────────────────────────────────
app.get("/api", (req, res) => {
  res.status(200).json({
    success: true,
    name: "SpendSmart AI API",
    version: "1.0.0",
    endpoints: {
      user: {
        "POST /api/user/add": "Create or update user profile",
        "GET  /api/user/:sessionId": "Get user profile",
      },
      analysis: {
        "GET /api/analysis?sessionId=": "Full financial analysis + AI summary",
      },
      chat: {
        "POST   /api/chat": "Send message to AI chatbot",
        "GET    /api/chat/history?sessionId=": "Retrieve chat history",
        "DELETE /api/chat/history": "Clear chat history",
      },
      history: {
        "GET    /api/history?sessionId=": "List financial reports",
        "GET    /api/history/:id": "Get single report",
        "DELETE /api/history/:id": "Delete a report",
      },
    },
  });
});

// ── 404 Handler ────────────────────────────────────────────────────────────
// Note: If you are using path.join and sendFile for the root, 
// ensure this doesn't block your static index.html
app.use(notFound);

// ── Global Error Handler (MUST be last) ───────────────────────────────────
app.use(globalErrorHandler);

// ── Start Server ───────────────────────────────────────────────────────────
if (require.main === module && process.env.NODE_ENV !== "production") {
  const PORT = parseInt(process.env.PORT) || 5000;
  app.listen(PORT, () => {
    console.log(`\n🚀 SpendSmart AI Backend running locally on port ${PORT}`);
    console.log(`   Environment : ${process.env.NODE_ENV || "development"}`);
    console.log(`   AI Provider : ${process.env.AI_PROVIDER || "gemini"}`);
  });
}

module.exports = app;