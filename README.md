# SpendSmart AI

> **Full-Stack Personal Finance & AI Planning Workspace**  
> Live Demo: [spend-smart-ai-rouge.vercel.app](https://spend-smart-ai-rouge.vercel.app) · Interactive Demo: [/app?demo=1](https://spend-smart-ai-rouge.vercel.app/app?demo=1)

SpendSmart AI combines a deterministic financial calculation engine (50-30-20 budgeting, EMI risk thresholds, emergency fund timelines, and 6-month savings forecasts) with a context-aware AI finance advisor tailored for Indian personal finance (PPF, ELSS, NPS, Section 80C).

---

## Key Features

- **Dashboard & Visualizations:** Real-time KPIs, interactive Chart.js Doughnut (expense breakdown) and Bar (6-month savings forecast) charts, and 1-click demo mode.
- **Transactions Ledger (Full CRUD):** Log daily income and expenses, search by merchant/note, filter by type/category, and export records to CSV.
- **Financial Risk & Budget Engine:** Rule-based financial health scoring, EMI burden detection (>25% caution, >35% risky), overspending alerts, and 6-month emergency fund planning.
- **Context-Aware AI Advisor:** Conversational advisor supporting English and Hindi (Devanagari), automatically grounded in the user's live financial snapshot with responsible-AI guardrails.
- **Report History:** Persistent financial analysis reports stored in MongoDB Atlas.
- **Multi-Provider AI Abstraction:** Switch between **Groq**, **Google Gemini**, and **OpenAI** via environment configuration.

---

## Architecture & Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Chart.js |
| **Backend** | Node.js, Express.js (MVC + Service Layer) |
| **Database** | MongoDB Atlas, Mongoose ODM (`User`, `Transaction`, `FinancialReport`, `ChatHistory`) |
| **AI Providers** | Groq (`openai/gpt-oss-120b`), Google Gemini (`gemini-2.0-flash`), OpenAI (`gpt-4o-mini`) |
| **Security** | Helmet, CORS allowlist, `express-rate-limit`, `express-validator`, 10KB payload cap |
| **Testing** | Node.js built-in test runner (`node --test`) |
| **Deployment** | Vercel Serverless (`vercel.json`) |

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service health & active AI provider |
| `POST` | `/api/user/add` | Create or update user financial profile |
| `GET` | `/api/user/:sessionId` | Fetch user profile |
| `GET` | `/api/transactions` | List/filter transactions + summary totals |
| `POST` | `/api/transactions` | Add a new income or expense entry |
| `DELETE` | `/api/transactions/:id` | Delete a transaction |
| `GET` | `/api/analysis` | Run full financial analysis + AI summary |
| `POST` | `/api/chat` | Send message to AI finance advisor |
| `GET` | `/api/chat/history` | Retrieve conversation history |
| `GET` | `/api/history` | List saved financial reports |

---

## Local Setup

### Prerequisites
- Node.js `>= 18.0.0`
- MongoDB Atlas URI
- API key for Groq, Gemini, or OpenAI

### Installation & Running

```bash
# 1. Clone the repository
git clone https://github.com/Arpit817/SpendSmart-AI.git
cd SpendSmart-AI

# 2. Install backend dependencies
npm run install:backend

# 3. Configure environment variables
cp backend/.env.example backend/.env
# Fill in MONGODB_URI, AI_PROVIDER, and your API key in backend/.env

# 4. Run tests
npm test

# 5. Start development server (http://localhost:5000)
npm run dev
```

---

## Disclaimer
SpendSmart AI provides educational financial planning insights only and is not a substitute for advice from a SEBI-registered financial advisor.
