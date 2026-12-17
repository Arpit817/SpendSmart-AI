# SpendSmart AI

A full-stack personal finance workspace that pairs deterministic budgeting math with an India-focused AI financial advisor.

**Live App:** [spend-smart-ai-rouge.vercel.app](https://spend-smart-ai-rouge.vercel.app)  
**Try Without Signing Up:** [Launch Live Demo](https://spend-smart-ai-rouge.vercel.app/app?demo=1)

---

## Why SpendSmart AI?

Most AI finance demos let an LLM guess numbers—which leads to math errors.  
SpendSmart AI separates **calculation** from **conversation**:

1. **Deterministic Engine** computes spending ratios, EMI risk, emergency fund targets, and 6-month scenarios in pure JavaScript.
2. **AI Advisor** receives your verified financial snapshot as context to answer budgeting and Indian tax-planning questions (PPF, ELSS, NPS, Section 80C) in **English or Hindi**.

---

## Core Features

- **Authentication & Demo Mode** — Email/password login and signup with `bcryptjs` + JWT, plus a 1-click Demo Account.
- **Dashboard & Charts** — Monthly income, expenses, net savings, and interactive Chart.js doughnut & bar visualizations.
- **Transactions Ledger** — Add, search, filter, and delete daily income/expense entries, or export them to CSV.
- **Budgets & Goals** — Set monthly category limits and track live spending against them using MongoDB aggregation.
- **Risk & Analytics Report** — Rules-based financial health score, EMI burden check, and saved report history.
- **AI Finance Advisor** — Context-aware chat supporting Groq, Google Gemini, and OpenAI via a unified provider layer.

---

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Chart.js
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas (Mongoose)
- **AI Providers:** Groq (`openai/gpt-oss-120b`), Google Gemini, OpenAI
- **Security:** Helmet, CORS allowlist, `express-rate-limit`, `express-validator`, JWT ownership scoping
- **Testing & CI:** Node built-in test runner (`node --test`), GitHub Actions

---

## Quick Start (Local Setup)

### 1. Clone & Install

```bash
git clone https://github.com/Arpit817/SpendSmart-AI.git
cd SpendSmart-AI
npm run install:backend
```

### 2. Configure Environment

Copy the example file and add your keys inside `backend/.env`:

```bash
cp backend/.env.example backend/.env
```

Required variables:
- `MONGODB_URI` — Your MongoDB Atlas connection string
- `AI_PROVIDER` — `groq`, `gemini`, or `openai`
- `GROQ_API_KEY` (or `GEMINI_API_KEY` / `OPENAI_API_KEY`)
- `JWT_SECRET` — Any random secret string for signing auth tokens

### 3. Run Locally

```bash
npm test      # Run unit & ownership tests
npm run dev   # Start server at http://localhost:5000
```

---

## API Overview

| Group | Endpoints |
|---|---|
| **Auth** | `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/demo` · `GET /api/auth/me` |
| **Profile** | `POST /api/user/add` · `GET /api/user/:sessionId` |
| **Transactions** | `GET /api/transactions` · `POST /api/transactions` · `DELETE /api/transactions/:id` |
| **Budgets** | `GET /api/budgets` · `PUT /api/budgets` |
| **Analysis** | `POST /api/analysis` · `GET /api/analysis` |
| **AI Chat** | `POST /api/chat` · `GET /api/chat/history` · `DELETE /api/chat/history` |
| **History & Health** | `GET /api/history` · `GET /api/history/:id` · `GET /health` · `GET /ready` |

---

## Disclaimer

SpendSmart AI provides educational financial planning insights only and is not a substitute for advice from a SEBI-registered financial advisor.
