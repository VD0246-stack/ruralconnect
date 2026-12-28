# RuralConnect — Planned REST API Endpoints

> **Status:** Approved planning document (Step 3). Only `GET /api/health` is currently implemented and remains unchanged. All future feature endpoints are versioned under `/api/v1/`.

---

## 1. API Conventions

- **Base URL (planned modules):** `/api/v1`
- **Health check (currently implemented):** `GET /api/health`
- **Authentication:** Protected routes expect `Authorization: Bearer <supabase_jwt>`
- **Response envelope:**
  ```json
  { "success": true, "message": "...", "data": {} }
  ```
- **Common status codes:** `200 OK`, `201 Created`, `400 Bad Request` (Zod validation), `401 Unauthorized` (missing/invalid token), `403 Forbidden` (wrong role or not owner), `404 Not Found`, `409 Conflict` (duplicate), `500 Internal Server Error`.
- **Authorization:** Every protected endpoint enforces JWT authentication, role permission checks, and **resource ownership checks** inside backend services (backed by PostgreSQL Row Level Security on Supabase).
- **Role Legend:** `Public` (no login required), `Any Auth` (any logged-in user), or specific roles (`FARMER`, `WORKER`, `CONSUMER`, `EQUIPMENT_OWNER`, `MITRA_REP`, `ADMIN`).

---

## 2. Health Check (Implemented)

| Method | Endpoint | Purpose | Access | Status |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Confirm the Express API is running | Public | Implemented |

---

## 3. Profiles & Roles (MVP)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `POST` | `/api/v1/profiles/me` | Create initial profile after Supabase email/password signup and assign allowed public role(s) only (`FARMER`, `WORKER`, `CONSUMER`, `EQUIPMENT_OWNER`) | Any Auth |
| `GET` | `/api/v1/profiles/me` | Get current user's profile and assigned roles | Any Auth |
| `PATCH` | `/api/v1/profiles/me` | Update own profile fields (**cannot** modify roles) | Any Auth |
| `POST` | `/api/v1/profiles/me/roles` | Add an allowed self-selectable role only (rejects `MITRA_REP` and `ADMIN` with `403`) | Any Auth |
| `GET` | `/api/v1/profiles/:id` | View another user's public profile summary (excludes private email/phone) | Any Auth |

---

## 4. Admin & Catalog Management (MVP)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/users` | List/filter user accounts | `ADMIN` |
| `PATCH` | `/api/v1/admin/users/:id/status` | Verify, deactivate, or reactivate a user | `ADMIN` |
| `POST` | `/api/v1/admin/users/:id/roles` | Assign any role (including `MITRA_REP`, `ADMIN`) | `ADMIN` |
| `DELETE` | `/api/v1/admin/users/:id/roles/:role` | Revoke a role from a user | `ADMIN` |
| `GET` | `/api/v1/skills` | List master farming skills | Public |
| `POST` | `/api/v1/skills` | Add a new skill to the catalog | `ADMIN` |
| `GET` | `/api/v1/categories` | List product categories | Public |
| `POST` | `/api/v1/categories` | Add a new product category | `ADMIN` |

---

## 5. Worker Profiles & Skills (MVP)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/workers` | Search/filter workers by skill, district, state, availability | Any Auth |
| `GET` | `/api/v1/workers/:userId` | View a worker's profile and skills | Any Auth |
| `PUT` | `/api/v1/workers/me` | Create or update own worker profile | `WORKER` |
| `PUT` | `/api/v1/workers/me/skills` | Replace own skill selections | `WORKER` |

---

## 6. Agricultural Jobs & Applications (MVP)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/jobs` | Browse/filter jobs (crop, district, state, status, skill) | Public |
| `GET` | `/api/v1/jobs/:id` | View job details and required skills | Public |
| `POST` | `/api/v1/jobs` | Create a new job posting | `FARMER` |
| `PATCH` | `/api/v1/jobs/:id` | Update own job posting or status | `FARMER` (owner) |
| `DELETE` | `/api/v1/jobs/:id` | Cancel/delete own job posting | `FARMER` (owner) / `ADMIN` |
| `GET` | `/api/v1/jobs/:id/applications` | List applicants for own job posting | `FARMER` (owner) |
| `POST` | `/api/v1/jobs/:id/applications` | Apply to an open job | `WORKER` |
| `GET` | `/api/v1/applications/me` | View own submitted applications | `WORKER` |
| `PATCH` | `/api/v1/applications/:id` | Accept/reject (job owner) or withdraw (applicant) | `FARMER` (owner) / `WORKER` (applicant) |

---

## 7. Produce / Product Listings (MVP)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/products` | Browse/filter active produce listings | Public |
| `GET` | `/api/v1/products/:id` | View single product details | Public |
| `GET` | `/api/v1/products/me` | List own products (all statuses) | `FARMER` |
| `POST` | `/api/v1/products` | Create a new product listing | `FARMER` |
| `PATCH` | `/api/v1/products/:id` | Update own product listing | `FARMER` (owner) |
| `DELETE` | `/api/v1/products/:id` | Archive/delete own product listing | `FARMER` (owner) / `ADMIN` |

---

## 8. Orders (Phase 2 — Planned)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `POST` | `/api/v1/orders` | Create an order with one or more products | `CONSUMER` |
| `GET` | `/api/v1/orders/me` | List orders placed by current buyer | `CONSUMER` |
| `GET` | `/api/v1/orders/sales` | List order items for current farmer's products | `FARMER` |
| `GET` | `/api/v1/orders/:id` | View single order detail | Buyer / Seller / `ADMIN` |
| `PATCH` | `/api/v1/orders/:id/status` | Update order status (cancel/confirm/ship/deliver) | Buyer / Seller / `ADMIN` |

---

## 9. Equipment Listings & Bookings (Phase 2 — Planned)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/equipment` | Browse/filter rental equipment | Public |
| `GET` | `/api/v1/equipment/:id` | View equipment details | Public |
| `POST` | `/api/v1/equipment` | Create a new equipment listing | `EQUIPMENT_OWNER` |
| `PATCH` | `/api/v1/equipment/:id` | Update own equipment listing | `EQUIPMENT_OWNER` (owner) |
| `DELETE` | `/api/v1/equipment/:id` | Remove own equipment listing | `EQUIPMENT_OWNER` (owner) / `ADMIN` |
| `POST` | `/api/v1/equipment/:id/bookings` | Request an equipment booking | `FARMER` |
| `GET` | `/api/v1/bookings/me` | List own booking requests (as renter) | `FARMER` |
| `GET` | `/api/v1/bookings/incoming` | List booking requests for own equipment | `EQUIPMENT_OWNER` |
| `PATCH` | `/api/v1/bookings/:id/status` | Approve, reject, complete, or cancel booking | `EQUIPMENT_OWNER` (owner) / Renter |

---

## 10. Ratings & Reviews (Phase 2 — Schema Deferred)

> **Note:** Final endpoint paths and schema are deferred until the reviews module begins. Separate foreign-keyed review tables (e.g., `product_reviews`, `equipment_reviews`) are currently preferred, so endpoints may be scoped per resource (e.g., `/api/v1/products/:id/reviews`, `/api/v1/equipment/:id/reviews`).

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/<resource>/:id/reviews` | List reviews for a specific resource (tentative) | Public |
| `POST` | `/api/v1/<resource>/:id/reviews` | Submit a review (rating 1–5 + optional comment) (tentative) | Any Auth |
| `DELETE` | `/api/v1/reviews/:id` | Remove own review or moderate (tentative) | Author / `ADMIN` |

---

## 11. Community Discussions (Phase 3 — Planned)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/community/posts` | List/filter discussion posts by topic | Public |
| `GET` | `/api/v1/community/posts/:id` | View a post and its comments | Public |
| `POST` | `/api/v1/community/posts` | Create a new discussion post | Any Auth |
| `PATCH` | `/api/v1/community/posts/:id` | Edit own post | Author |
| `DELETE` | `/api/v1/community/posts/:id` | Delete own post or moderate | Author / `ADMIN` |
| `POST` | `/api/v1/community/posts/:id/comments` | Add a comment to a post | Any Auth |
| `DELETE` | `/api/v1/community/comments/:id` | Delete own comment or moderate | Author / `ADMIN` |

---

## 12. Government Schemes (Phase 3 — Planned)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/schemes` | Browse/filter government schemes (state, keyword) | Public |
| `GET` | `/api/v1/schemes/:id` | View full scheme details and official link | Public |
| `POST` | `/api/v1/schemes` | Add a scheme (generates embedding asynchronously) | `ADMIN` |
| `PATCH` | `/api/v1/schemes/:id` | Update a scheme and refresh embedding | `ADMIN` |
| `DELETE` | `/api/v1/schemes/:id` | Deactivate/remove a scheme | `ADMIN` |

---

## 13. MITRA Support Centres & Tickets (Phase 3 — Planned)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `GET` | `/api/v1/mitra/centres` | List/find MITRA support centres by state/district | Public |
| `POST` | `/api/v1/mitra/centres` | Create a MITRA centre | `ADMIN` |
| `POST` | `/api/v1/mitra/centres/:id/assignments` | Assign a `MITRA_REP` to a centre | `ADMIN` |
| `POST` | `/api/v1/tickets` | Raise a new support ticket | Any Auth |
| `GET` | `/api/v1/tickets/me` | List own support tickets | Any Auth |
| `GET` | `/api/v1/tickets` | List tickets for assigned MITRA centre(s) | `MITRA_REP` / `ADMIN` |
| `PATCH` | `/api/v1/tickets/:id` | Update ticket status / resolution note | `MITRA_REP` (assigned) / `ADMIN` |

---

## 14. AI Assistant (Phase 3 — Planned)

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| `POST` | `/api/v1/ai/ask` | Ask a question; backend runs pgvector search + Gemini and returns answer + sources | Any Auth (rate-limited) |
