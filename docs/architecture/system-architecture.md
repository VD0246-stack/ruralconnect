# RuralConnect — System Architecture

> **Status:** Approved planning document (Step 3). Only the React + Vite frontend skeleton, Express + TypeScript backend skeleton, and `GET /api/health` endpoint are currently implemented. Supabase, Prisma, authentication, and AI features are planned for future steps.

---

## 1. Architectural Style: Modular Monolith

RuralConnect uses a **modular monolithic architecture** with a strictly separated frontend and backend:

- **One frontend web app** (`frontend/`) built with React, TypeScript, Vite, and Tailwind CSS.
- **One backend API server** (`backend/`) built with Node.js, Express, and TypeScript.
- **One relational database** (PostgreSQL hosted on Supabase), accessed exclusively by the backend through Prisma ORM (planned), plus optional `pgvector` for semantic search in a later phase.

Why a modular monolith instead of microservices?
- Much simpler to develop, debug, test, and deploy as a student/portfolio project.
- Still keeps clear boundaries inside `backend/src/modules/<feature>/` (routes → controller → service → database), so any module could be extracted later if real scale ever demanded it.
- Avoids distributed-system overhead (message queues, network retries, service discovery, multiple databases).

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart TD
    User["User (Browser / Mobile Web)"]

    subgraph Client["Frontend Layer (Vite + React + TS)"]
        UI["Pages & Reusable Components"]
        Router["React Router"]
        ApiClient["API Client (fetch + JWT header)"]
        AuthClient["Supabase Auth Client (planned)"]
    end

    subgraph Server["Backend Layer (Modular Monolith)"]
        Express["Express API (Node.js + TS)"]
        Middleware["Middleware (CORS, Auth, RBAC, Zod, Error)"]
        Modules["Feature Modules (routes / controllers / services)"]
        Prisma["Prisma ORM (planned)"]
    end

    subgraph External["External Managed Services (planned)"]
        SupabaseAuth["Supabase Auth"]
        Postgres["PostgreSQL + pgvector (Supabase)"]
        Storage["Supabase Storage (images / files)"]
        Gemini["Gemini API (backend only)"]
    end

    User --> UI
    UI --> Router
    UI --> ApiClient
    UI --> AuthClient

    AuthClient -->|"Login / Signup / Session"| SupabaseAuth
    ApiClient -->|"HTTPS JSON + Bearer JWT"| Express
    Express --> Middleware
    Middleware --> Modules
    Modules --> Prisma
    Modules -->|"Verify JWT / Admin ops"| SupabaseAuth
    Modules -->|"Upload / Signed URLs"| Storage
    Modules -->|"Prompt + RAG context"| Gemini
    Prisma --> Postgres
```

---

## 3. Layer Responsibilities

### Frontend (`frontend/`)
- Renders responsive screens and interactive forms using React, TypeScript, Tailwind CSS (and planned shadcn/ui components).
- Handles client-side navigation via React Router.
- Manages user sign-in/sign-up session tokens with the **public** Supabase anon key (never the service role key).
- Sends HTTP requests to the backend API and displays loading, success, and error states.
- **Never** talks directly to PostgreSQL, stores secrets, or calls Gemini directly.

### Backend (`backend/`)
- Acts as the **single trusted gatekeeper** for all business logic and data access.
- Planned folder layout per feature module:
  - `*.routes.ts` — Maps HTTP methods and URLs to middleware and controllers.
  - `*.validation.ts` — Validates request body, params, and query strings with Zod.
  - `*.controller.ts` — Reads validated HTTP input, calls a service, and sends the HTTP response.
  - `*.service.ts` — Contains business rules, authorization checks, and Prisma database calls.
- Validates environment variables at startup (`src/config/env.ts`).
- Handles errors centrally (`src/middleware/error.middleware.ts`) so stack traces and secrets are never leaked in production.

### Database & Managed Services (Supabase — Planned)
- **PostgreSQL:** Primary relational store enforcing foreign keys, uniqueness, and data integrity.
- **pgvector:** PostgreSQL extension enabling vector similarity search (planned for government scheme recommendations and AI retrieval).
- **Supabase Auth:** Manages user accounts, password hashing, email/phone verification, and signed JWT access tokens.
- **Supabase Storage:** Stores uploaded media such as product photos and equipment photos (keeping large binary files out of PostgreSQL).

---

## 4. How Frontend Communicates with Backend

1. The frontend calls versioned REST endpoints under `/api/v1/` over HTTPS/JSON (e.g., `GET /api/v1/jobs`, `POST /api/v1/products`). The existing health check remains unchanged at `GET /api/health`.
2. The frontend attaches the user's Supabase JWT in the `Authorization: Bearer <access_token>` header for protected endpoints.
3. The backend enables **CORS** (to be configured in a future step using `FRONTEND_URL`) so only trusted origins can call the API from a browser.
4. Every backend response follows a consistent JSON envelope:
   - Success:
     ```json
     {
       "success": true,
       "message": "Optional human-readable summary",
       "data": {}
     }
     ```
   - Error:
     ```json
     {
       "success": false,
       "message": "Readable error explanation",
       "errors": {}
     }
     ```
5. List endpoints will support query parameters such as `page`, `limit`, `search`, `state`, `district`, and `status`.

---

## 5. Planned Authentication Flow

Supabase Auth handles identity (who you are), while the RuralConnect backend handles authorization (what you are allowed to do).

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant FE as React Frontend
    participant SA as Supabase Auth
    participant BE as Express Backend
    participant DB as PostgreSQL

    U->>FE: Enter email & password (MVP)
    FE->>SA: Sign up / Sign in request
    SA-->>FE: Access token (JWT) + Refresh token
    FE->>BE: GET /api/v1/profiles/me (Authorization: Bearer JWT)
    BE->>BE: Auth middleware verifies JWT signature
    BE->>DB: Load profile & assigned roles (by user id)
    DB-->>BE: Profile + roles
    BE-->>FE: 200 OK { success: true, data: profile }
```

### Key Auth Principles
- **MVP signup method:** Email and password via Supabase Auth. `phone` remains nullable in `profiles` to support optional phone/OTP login in a future phase.
- **First-login profile sync:** After a user signs up in Supabase Auth, the frontend calls an onboarding endpoint (`POST /api/v1/profiles/me`) so the backend creates the matching `profiles` row and assigns only allowed public role(s) (`FARMER`, `WORKER`, `CONSUMER`, `EQUIPMENT_OWNER`) in `user_roles`.
- **Server-side verification:** Every protected route verifies the JWT on the backend; the backend never trusts a `user_id` or `role` sent in the request body for authorization decisions.
- **No privilege escalation:** Normal signup and profile-update APIs (`POST/PATCH /api/v1/profiles/me`) strictly forbid assigning `ADMIN` or `MITRA_REP`. Those roles can only be granted by an authorized `ADMIN`.
- **Defense in depth (Backend + RLS):**
  - **Backend layer:** Verifies JWT (`requireAuth`), checks role permissions (`requireRole`), and verifies **resource ownership** inside service functions (e.g., confirming `job.posted_by_id === req.user.id`).
  - **Database layer (PostgreSQL RLS):** Row Level Security will be enabled on Supabase tables alongside backend authorization as an extra safety net, so direct access using the public anon key cannot bypass access rules or read/modify unauthorized rows. (The backend accesses PostgreSQL strictly over server-side credentials, never exposing DB credentials or the service role key to browsers.)

---

## 6. Planned AI Assistant Integration (Gemini + pgvector)

AI features (for example, answering farmer questions about government schemes or helping draft listings) will run **strictly on the backend** to keep `GEMINI_API_KEY` private.

```mermaid
flowchart LR
    User["User Question"] --> FE["React Frontend"]
    FE -->|"POST /api/v1/ai/ask (JWT)"| BE["Express AI Module"]
    BE -->|"1. Embed question"| GeminiEmbed["Gemini Embeddings API"]
    GeminiEmbed --> BE
    BE -->|"2. Similarity search"| PGV["PostgreSQL (pgvector)"]
    PGV -->|"Top matching schemes / guides"| BE
    BE -->|"3. Grounded prompt + context"| GeminiLLM["Gemini Generation API"]
    GeminiLLM --> BE
    BE -->|"4. Answer + source citations"| FE
```

### Why RAG (Retrieval-Augmented Generation)?
- Reduces made-up answers (hallucinations) by grounding Gemini responses in verified records stored in `government_schemes`.
- Returns source links/titles so farmers can double-check official scheme eligibility.
- Allows adding rate limiting, input validation, and logging in one place (the backend AI module).

---

## 7. Planned Deployment Architecture

```mermaid
flowchart TD
    Users["Users (Desktop & Mobile)"]
    FEHost["Frontend Host (Vercel / Netlify)"]
    BEHost["Backend Host (Render / Railway)"]
    Supa["Supabase (PostgreSQL + Auth + Storage)"]
    Gem["Gemini API"]

    Users -->|"HTTPS"| FEHost
    Users -->|"API HTTPS"| BEHost
    BEHost -->|"Pooled DATABASE_URL"| Supa
    BEHost -->|"HTTPS + GEMINI_API_KEY"| Gem
    FEHost -->|"Public Anon Key (Auth only)"| Supa
```

- **Frontend:** Static production build (`npm run build` → `dist/`) deployed on a CDN host (e.g., Vercel or Netlify) with only public env vars (`VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- **Backend:** Compiled Express server (`npm run build` → `dist/server.js`, started with `npm start`) deployed on a Node hosting platform (e.g., Render or Railway) holding all secret env vars (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`).
- **Database:** Managed Supabase PostgreSQL using:
  - `DATABASE_URL` (pooled connection) for normal API traffic.
  - `DIRECT_URL` (direct connection) for running Prisma migrations safely.
- **CI/CD (future):** GitHub Actions workflows in `.github/workflows/` to run `typecheck`, `lint`, `build`, and automated tests on every pull request.

---

## 8. Security & Non-Functional Principles

- **Zero secrets in frontend code or Git.**
- **Validate all inputs** with Zod before touching business logic or the database.
- **Defense in depth (RBAC + Ownership + RLS):** Every protected action checks role permissions and resource ownership in backend services, backed by PostgreSQL Row Level Security (RLS) on Supabase tables.
- **API versioning:** Keep `/api/health` unchanged and prefix all future feature routes with `/api/v1/`.
- **Prepared for testing:** `app.ts` is separated from `server.ts` so Supertest can test API routes directly without binding a port.
- **Responsive & accessible UI:** Designed for mobile-first rural connectivity (lightweight payloads, clear feedback states).
