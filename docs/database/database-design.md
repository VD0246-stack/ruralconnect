# RuralConnect — Relational Database Design (PostgreSQL)

> **Status:** Approved planning document (Step 3). No Prisma schema, migrations, or Supabase database connection have been created yet.

---

## 0. Approved Design Decisions

1. **MVP Scope:** Initial Prisma implementation will include **only the 10 MVP tables** listed in Section 3. All Phase 2 and Phase 3 tables remain planned for later migrations.
2. **Role Representation:** `user_roles.role` uses the **PostgreSQL `ENUM` `role_name`** (strongly typed, simpler than a separate `roles` lookup table).
3. **Multi-Role & Escalation Protection:** Users can hold multiple roles via `user_roles` (`UNIQUE (user_id, role)`). Only `FARMER`, `WORKER`, `CONSUMER`, and `EQUIPMENT_OWNER` are self-selectable; `MITRA_REP` and `ADMIN` require an authorized `ADMIN`.
4. **MVP Auth Method:** Email and password via Supabase Auth. `profiles.phone` remains nullable for future OTP support.
5. **Reviews Table (Deferred):** Final database design for reviews is deferred until the reviews module begins. **Separate foreign-keyed review tables** (e.g., `product_reviews`, `equipment_reviews`) are currently preferred over a single polymorphic table for stronger database-level referential integrity.
6. **Row Level Security (RLS):** PostgreSQL RLS will be enabled on Supabase tables alongside backend role + ownership checks as defense in depth against unauthorized direct anon-key access.

---

## 1. General Conventions

- **Database Engine:** PostgreSQL (hosted on Supabase).
- **ORM (planned):** Prisma ORM using SQL migrations (`prisma migrate`).
- **Naming:** `snake_case` plural table names and `snake_case` column names (mapped cleanly to `camelCase` in TypeScript/Prisma via `@map` and `@@map`).
- **Primary Keys:** `UUID` (`gen_random_uuid()`), except `profiles.id` which reuses the Supabase `auth.users.id` UUID so auth and application data share one identity key.
- **Timestamps:** `TIMESTAMPTZ` (UTC) for `created_at` and `updated_at`.
- **Money & Quantities:** `NUMERIC(12, 2)` (never `FLOAT`/`DOUBLE`) to avoid floating-point rounding bugs with currency and weights.
- **Enums:** PostgreSQL `ENUM` types (documented below each phase) for constrained status and unit fields.

---

## 2. Phase Overview

| Phase | Tables | Goal |
| --- | --- | --- |
| **MVP (Phase 1)** | `profiles`, `user_roles`, `skills`, `worker_profiles`, `worker_skills`, `jobs`, `job_skills`, `job_applications`, `product_categories`, `products` | Core identity, multi-role access, worker profiles, agricultural jobs & applications, and produce listings. |
| **Phase 2 (Planned)** | `orders`, `order_items`, `equipment`, `equipment_bookings`, plus reviews *(deferred — separate FK tables preferred)* | Produce purchasing, equipment rental marketplace, and trust/ratings. |
| **Phase 3 (Planned)** | `mitra_centres`, `mitra_assignments`, `support_tickets`, `community_posts`, `community_comments`, `government_schemes` | MITRA support centres, community forum, government schemes, and `pgvector` AI retrieval. |

---

## 3. MVP Tables (Phase 1)

### 3.1 `profiles`
Stores domain profile information for every registered user (1-to-1 with Supabase `auth.users`).

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK** — matches Supabase `auth.users.id` |
| `full_name` | `VARCHAR(120)` | `NOT NULL` |
| `email` | `VARCHAR(255)` | `UNIQUE`, nullable (required for MVP email/password signup; nullable long-term for future phone-only OTP) |
| `phone` | `VARCHAR(20)` | `UNIQUE`, nullable (reserved for future phone/OTP support) |
| `avatar_url` | `TEXT` | nullable (Supabase Storage URL) |
| `village` | `VARCHAR(120)` | nullable |
| `district` | `VARCHAR(120)` | `NOT NULL` |
| `state` | `VARCHAR(100)` | `NOT NULL` |
| `preferred_language` | `VARCHAR(10)` | `NOT NULL`, default `'en'` (e.g., `en`, `hi`) |
| `is_verified` | `BOOLEAN` | `NOT NULL`, default `false` |
| `is_active` | `BOOLEAN` | `NOT NULL`, default `true` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

- **Relationships:** 1:N with `user_roles`, `jobs`, `job_applications`, `products`; 1:0..1 with `worker_profiles`.
- **MVP Email/Password Auth:** `profiles.email` is used for MVP signup via Supabase Auth; `phone` stays nullable for future OTP support. At least one of `email` or `phone` should be non-null (`CHECK (email IS NOT NULL OR phone IS NOT NULL)`).
- **Planned RLS Policy:** Enable PostgreSQL Row Level Security on `profiles` so direct anon-key access cannot read private fields (like email/phone) of other users or modify another user's profile (`auth.uid() = id`).

---

### 3.2 `user_roles`
Enables a single user to hold multiple roles simultaneously (e.g., `FARMER` + `EQUIPMENT_OWNER`).

- **Enum `role_name`:** `'FARMER' | 'WORKER' | 'CONSUMER' | 'EQUIPMENT_OWNER' | 'MITRA_REP' | 'ADMIN'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `user_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `role` | `role_name` | `NOT NULL` |
| `assigned_by_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE SET NULL`), nullable |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |

- **Relationships:** N:1 with `profiles`.
- **Important Constraints:** `UNIQUE (user_id, role)` prevents assigning the same role twice to one user.
- **Planned RLS Policy:** Enable PostgreSQL Row Level Security on `user_roles` so users cannot insert, update, or delete their own privileged roles (`MITRA_REP`, `ADMIN`) via any direct client query. Role writes are performed exclusively through backend authorization logic.

---

### 3.3 `skills`
Shared master catalog of agricultural skills (e.g., Sowing, Harvesting, Tractor Driving, Irrigation).

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `name` | `VARCHAR(80)` | `UNIQUE`, `NOT NULL` |
| `category` | `VARCHAR(60)` | nullable (e.g., `Crop Care`, `Machinery`, `Livestock`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |

- **Relationships:** M:N with `worker_profiles` (via `worker_skills`) and M:N with `jobs` (via `job_skills`).

---

### 3.4 `worker_profiles`
Optional extension table storing fields that only apply to users with the `WORKER` role (keeps `profiles` clean for consumers and farmers).

- **Enum `availability_status`:** `'AVAILABLE' | 'BUSY' | 'UNAVAILABLE'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `user_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE CASCADE`), `UNIQUE`, `NOT NULL` |
| `bio` | `TEXT` | nullable |
| `experience_years` | `SMALLINT` | `NOT NULL`, default `0`, `CHECK (experience_years >= 0)` |
| `expected_daily_wage` | `NUMERIC(10, 2)` | nullable, `CHECK (expected_daily_wage >= 0)` |
| `availability_status` | `availability_status` | `NOT NULL`, default `'AVAILABLE'` |
| `service_radius_km` | `SMALLINT` | nullable, `CHECK (service_radius_km > 0)` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

- **Relationships:** 1:1 with `profiles`; 1:N with `worker_skills`.

---

### 3.5 `worker_skills`
Join table linking workers to their skills.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `worker_profile_id` | `UUID` | **FK** → `worker_profiles.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `skill_id` | `UUID` | **FK** → `skills.id` (`ON DELETE RESTRICT`), `NOT NULL` |

- **Important Constraints:** `UNIQUE (worker_profile_id, skill_id)`.

---

### 3.6 `jobs`
Agricultural job postings created by farmers/landowners.

- **Enum `wage_unit`:** `'DAILY' | 'HOURLY' | 'TOTAL'`
- **Enum `job_status`:** `'OPEN' | 'FILLED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `posted_by_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `title` | `VARCHAR(160)` | `NOT NULL` |
| `description` | `TEXT` | `NOT NULL` |
| `crop_type` | `VARCHAR(80)` | nullable |
| `location_village` | `VARCHAR(120)` | nullable |
| `location_district` | `VARCHAR(120)` | `NOT NULL` |
| `location_state` | `VARCHAR(100)` | `NOT NULL` |
| `wage_amount` | `NUMERIC(10, 2)` | `NOT NULL`, `CHECK (wage_amount > 0)` |
| `wage_unit` | `wage_unit` | `NOT NULL`, default `'DAILY'` |
| `workers_needed` | `SMALLINT` | `NOT NULL`, `CHECK (workers_needed > 0)` |
| `start_date` | `DATE` | `NOT NULL` |
| `end_date` | `DATE` | nullable, `CHECK (end_date IS NULL OR end_date >= start_date)` |
| `status` | `job_status` | `NOT NULL`, default `'OPEN'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

- **Relationships:** N:1 with `profiles` (poster); M:N with `skills` (via `job_skills`); 1:N with `job_applications`.
- **Recommended Indexes:** `(status, location_state, location_district)`, `(posted_by_id)`.

---

### 3.7 `job_skills`
Join table specifying required or preferred skills for a job posting.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `job_id` | `UUID` | **FK** → `jobs.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `skill_id` | `UUID` | **FK** → `skills.id` (`ON DELETE RESTRICT`), `NOT NULL` |

- **Important Constraints:** `UNIQUE (job_id, skill_id)`.

---

### 3.8 `job_applications`
Tracks workers applying to job postings and the farmer's decision.

- **Enum `application_status`:** `'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `job_id` | `UUID` | **FK** → `jobs.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `worker_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `cover_note` | `TEXT` | nullable |
| `status` | `application_status` | `NOT NULL`, default `'PENDING'` |
| `applied_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

- **Relationships:** N:1 with `jobs`; N:1 with `profiles` (worker).
- **Important Constraints:** `UNIQUE (job_id, worker_id)` prevents duplicate applications by the same worker to the same job.

---

### 3.9 `product_categories`
Lookup table for grouping agricultural produce (e.g., Grains, Vegetables, Fruits, Dairy, Pulses).

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `name` | `VARCHAR(80)` | `UNIQUE`, `NOT NULL` |
| `slug` | `VARCHAR(80)` | `UNIQUE`, `NOT NULL` |

- **Relationships:** 1:N with `products`.

---

### 3.10 `products`
Produce/product listings posted by farmers for sale.

- **Enum `product_unit`:** `'KG' | 'QUINTAL' | 'TON' | 'DOZEN' | 'PIECE' | 'LITER'`
- **Enum `product_status`:** `'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'ARCHIVED'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `seller_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `category_id` | `UUID` | **FK** → `product_categories.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `title` | `VARCHAR(160)` | `NOT NULL` |
| `description` | `TEXT` | nullable |
| `price_per_unit` | `NUMERIC(12, 2)` | `NOT NULL`, `CHECK (price_per_unit > 0)` |
| `unit` | `product_unit` | `NOT NULL` |
| `available_quantity` | `NUMERIC(12, 2)` | `NOT NULL`, `CHECK (available_quantity >= 0)` |
| `harvest_date` | `DATE` | nullable |
| `location_district` | `VARCHAR(120)` | `NOT NULL` |
| `location_state` | `VARCHAR(100)` | `NOT NULL` |
| `image_url` | `TEXT` | nullable (Supabase Storage URL) |
| `status` | `product_status` | `NOT NULL`, default `'ACTIVE'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

- **Relationships:** N:1 with `profiles` (seller); N:1 with `product_categories`; 1:N with `order_items` (Phase 2).
- **Recommended Indexes:** `(status, category_id, location_state, location_district)`, `(seller_id)`.

---

## 4. Future-Phase Tables — Phase 2 (Orders, Equipment, Reviews)

### 4.1 `orders`
Tracks consumer produce purchases.

- **Enum `order_status`:** `'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `buyer_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `status` | `order_status` | `NOT NULL`, default `'PENDING'` |
| `total_amount` | `NUMERIC(12, 2)` | `NOT NULL`, `CHECK (total_amount >= 0)` |
| `delivery_address` | `TEXT` | `NOT NULL` |
| `notes` | `TEXT` | nullable |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

---

### 4.2 `order_items`
Individual product lines inside an order.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `order_id` | `UUID` | **FK** → `orders.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `product_id` | `UUID` | **FK** → `products.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `seller_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `quantity` | `NUMERIC(12, 2)` | `NOT NULL`, `CHECK (quantity > 0)` |
| `unit_price` | `NUMERIC(12, 2)` | `NOT NULL` — **price snapshot** at order time |
| `subtotal` | `NUMERIC(12, 2)` | `NOT NULL` |

- **Why snapshot `unit_price`?** If a farmer later changes a product's price, historical orders still show the exact amount the buyer agreed to pay.

---

### 4.3 `equipment`
Agricultural machinery listed by equipment owners for rent.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `owner_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `name` | `VARCHAR(140)` | `NOT NULL` |
| `equipment_type` | `VARCHAR(80)` | `NOT NULL` (e.g., Tractor, Harvester, Rotavator, Sprayer) |
| `description` | `TEXT` | nullable |
| `rate_per_day` | `NUMERIC(10, 2)` | `NOT NULL`, `CHECK (rate_per_day > 0)` |
| `rate_per_hour` | `NUMERIC(10, 2)` | nullable, `CHECK (rate_per_hour > 0)` |
| `location_district` | `VARCHAR(120)` | `NOT NULL` |
| `location_state` | `VARCHAR(100)` | `NOT NULL` |
| `image_url` | `TEXT` | nullable |
| `is_available` | `BOOLEAN` | `NOT NULL`, default `true` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

---

### 4.4 `equipment_bookings`
Tracks rental requests and confirmed bookings.

- **Enum `booking_status`:** `'PENDING' | 'APPROVED' | 'REJECTED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `equipment_id` | `UUID` | **FK** → `equipment.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `renter_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `start_date` | `DATE` | `NOT NULL` |
| `end_date` | `DATE` | `NOT NULL`, `CHECK (end_date >= start_date)` |
| `total_price` | `NUMERIC(12, 2)` | `NOT NULL`, `CHECK (total_price >= 0)` |
| `status` | `booking_status` | `NOT NULL`, default `'PENDING'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

- **Future integrity note:** Overlapping approved/active bookings for the same equipment should be prevented in service logic (and optionally with a PostgreSQL `EXCLUDE` constraint using `btree_gist` later).

---

### 4.5 Reviews & Ratings *(Deferred — Design TBD)*

Final table design is **deferred** until the reviews module is implemented.

- **Current Preference:** **Separate foreign-keyed review tables** (for example: `product_reviews`, `equipment_reviews`, `job_reviews`) rather than a single polymorphic `reviews(target_type, target_id)` table.
- **Why preferred:** Real PostgreSQL foreign keys guarantee referential integrity (every review must point to an existing product, equipment item, or job), prevent orphaned records via `ON DELETE CASCADE`, and simplify Prisma relations and RLS policies.
- **Alternative previously considered:** A single polymorphic `reviews` table (`target_type`, `target_id`) reduces table count, but PostgreSQL cannot enforce a single FK constraint across multiple target tables.
- **Planned common columns (per table):** `id` (`UUID` PK), `author_id` (`UUID` FK → `profiles.id`), target FK (e.g., `product_id` / `equipment_id`), `rating` (`SMALLINT`, `CHECK (rating BETWEEN 1 AND 5)`), `comment` (`TEXT`, nullable), `created_at` (`TIMESTAMPTZ`), plus a `UNIQUE (author_id, <target_id>)` constraint.

---

## 5. Future-Phase Tables — Phase 3 (Community, Schemes, MITRA Support)

### 5.1 `mitra_centres`
Physical local support centres operated by MITRA representatives.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `name` | `VARCHAR(160)` | `NOT NULL` |
| `address` | `TEXT` | `NOT NULL` |
| `village` | `VARCHAR(120)` | nullable |
| `district` | `VARCHAR(120)` | `NOT NULL` |
| `state` | `VARCHAR(100)` | `NOT NULL` |
| `contact_phone` | `VARCHAR(20)` | nullable |
| `operating_hours` | `VARCHAR(120)` | nullable |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

---

### 5.2 `mitra_assignments`
Links `MITRA_REP` users to the support centre(s) they staff.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `centre_id` | `UUID` | **FK** → `mitra_centres.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `representative_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |

- **Constraints:** `UNIQUE (centre_id, representative_id)`.

---

### 5.3 `support_tickets`
Tracks help requests raised by users and handled by MITRA representatives.

- **Enum `ticket_status`:** `'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'`

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `requester_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE RESTRICT`), `NOT NULL` |
| `centre_id` | `UUID` | **FK** → `mitra_centres.id` (`ON DELETE SET NULL`), nullable |
| `assigned_rep_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE SET NULL`), nullable |
| `subject` | `VARCHAR(160)` | `NOT NULL` |
| `description` | `TEXT` | `NOT NULL` |
| `resolution_note` | `TEXT` | nullable |
| `status` | `ticket_status` | `NOT NULL`, default `'OPEN'` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

---

### 5.4 `community_posts`
Community discussion threads for farmers, workers, and rural stakeholders.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `author_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `title` | `VARCHAR(180)` | `NOT NULL` |
| `body` | `TEXT` | `NOT NULL` |
| `topic` | `VARCHAR(80)` | nullable (e.g., `Soil Health`, `Weather`, `Market Prices`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

---

### 5.5 `community_comments`
Replies attached to community discussion posts.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `post_id` | `UUID` | **FK** → `community_posts.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `author_id` | `UUID` | **FK** → `profiles.id` (`ON DELETE CASCADE`), `NOT NULL` |
| `body` | `TEXT` | `NOT NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |

---

### 5.6 `government_schemes`
Verified central and state agricultural schemes, with a planned `pgvector` column for semantic search and AI RAG answers.

| Column | Data Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | **PK**, default `gen_random_uuid()` |
| `title` | `VARCHAR(200)` | `NOT NULL` |
| `summary` | `TEXT` | `NOT NULL` |
| `eligibility` | `TEXT` | `NOT NULL` |
| `benefits` | `TEXT` | `NOT NULL` |
| `state_scope` | `VARCHAR(100)` | nullable (`NULL` = All India) |
| `official_url` | `TEXT` | nullable |
| `is_active` | `BOOLEAN` | `NOT NULL`, default `true` |
| `embedding` | `vector(768)` | nullable — **planned `pgvector`** for Gemini embeddings (dimension finalized when model is chosen) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL`, default `now()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` |
