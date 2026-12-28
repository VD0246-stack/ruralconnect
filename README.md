# RuralConnect

A unified digital ecosystem for India's agricultural community—connecting farmers, agricultural workers, consumers, equipment owners, and rural support representatives on a single platform.

> **Project Status:** Step 1 (Project Initialization) complete. The repository foundation, tooling, and health-check API are in place. Database integration, authentication, and domain modules will be built incrementally.

---

## Problem Statement

Rural agricultural stakeholders in India often rely on fragmented, informal channels to sell produce, hire seasonal labor, rent farming equipment, and access support services. This leads to price opacity, middleman dependency, underutilized machinery, and delayed assistance.

## Project Objectives

- Provide a unified, role-aware platform for farmers, workers, consumers, equipment owners, and rural support representatives.
- Maintain a clean, modular monolithic architecture that is easy to understand, test, and scale.
- Enforce strong engineering practices: end-to-end TypeScript, validated inputs and environment variables, centralized error handling, and strict separation of secrets.
- Build every module incrementally with clear documentation suitable for real-world use and technical review.

---

## Technology Stack

### Frontend
- **React** + **TypeScript** + **Vite**
- **Tailwind CSS** (v4, via `@tailwindcss/vite`)
- **React Router**
- **Lucide React**
- **ESLint** & **Prettier**

### Backend
- **Node.js** + **Express.js** + **TypeScript**
- **Zod** (environment variable and request validation)
- **tsx** (TypeScript development runner)
- **ESLint** & **Prettier**
- **Prisma ORM** *(planned — to be added during database integration)*

### Planned Future Integrations
- **PostgreSQL** via **Supabase** (with `pgvector` for semantic search)
- **Supabase Auth** & **Supabase Storage**
- **Gemini API** (backend-only AI capabilities)
- **Testing:** Vitest, Supertest, Playwright

### Tooling
- **npm** (independent `package.json` in `frontend/` and `backend/`)
- **Git** & **GitHub**

---

## Initial Folder Structure

```text
ruralconnect/
├── frontend/                  # React + TypeScript + Vite client application
│   ├── src/
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── backend/                   # Node.js + Express + TypeScript modular monolith API
│   ├── src/
│   │   ├── config/
│   │   │   └── env.ts         # Zod-validated environment configuration
│   │   ├── middleware/
│   │   │   └── error.middleware.ts
│   │   ├── routes/
│   │   │   └── health.routes.ts
│   │   ├── app.ts             # Express app configuration
│   │   └── server.ts          # Server bootstrap & graceful startup
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package.json
│   └── tsconfig.json
│
├── docs/
│   ├── architecture/          # Architecture decisions and diagrams
│   ├── database/              # Schema notes and ER diagrams
│   └── api/                   # API specifications
│
├── .github/
│   └── workflows/             # CI/CD workflow definitions
│
├── .gitignore
├── LICENSE
└── README.md
```

---

## Prerequisites

- **Node.js** v20+ (developed with v24.19.0)
- **npm** v10+

---

## Installation

Install dependencies independently inside `frontend/` and `backend/`:

```bash
# 1. Install frontend dependencies
cd frontend
npm install

# 2. Install backend dependencies
cd ../backend
npm install
```

> **Windows PowerShell tip:** If PowerShell blocks `npm.ps1` due to execution policy, use `npm.cmd` instead of `npm` (e.g., `npm.cmd install`, `npm.cmd run dev`).

---

## Environment Variable Setup

The backend validates environment variables at startup using Zod. Create a local `backend/.env` file by copying the template:

```bash
cd backend
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Available variables in `backend/.env.example`:

| Variable | Default / Required | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port on which the Express API listens |
| `NODE_ENV` | `development` | Runtime environment (`development`, `test`, `production`) |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed frontend origin (used later for CORS) |
| `SUPABASE_URL` | *(future)* | Supabase project URL |
| `SUPABASE_ANON_KEY` | *(future)* | Supabase anonymous public key |
| `SUPABASE_SERVICE_ROLE_KEY` | *(future, secret)* | Supabase admin key — **backend only** |
| `DATABASE_URL` | *(future, secret)* | Pooled PostgreSQL connection string — **backend only** |
| `DIRECT_URL` | *(future, secret)* | Direct PostgreSQL connection string for migrations — **backend only** |
| `GEMINI_API_KEY` | *(future, secret)* | Gemini API key — **backend only** |

> Never commit `.env` files to Git or expose backend secrets (`SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, `GEMINI_API_KEY`) in frontend code.

---

## Running Locally

Open two terminal windows (one for backend, one for frontend):

### Start the Backend API

```bash
cd backend
npm run dev
```

The API will run at `http://localhost:5000`.

### Start the Frontend App

```bash
cd frontend
npm run dev
```

The web app will run at `http://localhost:5173`.

### Useful Scripts (both `frontend/` and `backend/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Type-check and build for production |
| `npm run lint` | Run ESLint across source files |
| `npm run format` | Format code with Prettier |
| `npm run format:check` | Check formatting without modifying files |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |

---

## API Reference (Current)

### Health Check

Verifies that the Express API server is running and responsive.

- **Method:** `GET`
- **URL:** `/api/health`
- **Full local URL:** `http://localhost:5000/api/health`
- **Status Code:** `200 OK`
- **Response:**

```json
{
  "success": true,
  "message": "RuralConnect API is running"
}
```
