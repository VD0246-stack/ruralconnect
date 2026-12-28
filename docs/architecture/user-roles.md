# RuralConnect — User Roles & Permissions

> **Status:** Approved planning document (Step 3). Authorization checks will be implemented in backend middleware and services—alongside PostgreSQL Row Level Security (RLS)—after authentication and database setup.

---

## 1. Multi-Role Design

In real rural communities, **one person often plays multiple roles**. For example:
- A **Farmer** who owns a tractor may also act as an **Equipment Owner**.
- A **Farmer** may also browse and buy fresh produce as a **Consumer**.
- An **Agricultural Worker** may also participate as a **Consumer**.

To support this naturally, RuralConnect will **not** store a single `role` string column on the user profile. Instead:
- Every person has **one** account in `profiles` (linked 1-to-1 with Supabase `auth.users`).
- Each user can hold **one or more** roles in the `user_roles` table using a **PostgreSQL `ENUM` (`role_name`)** with a unique constraint on `(user_id, role)`. *(Approved decision.)*
- Users may self-select only standard public roles (`FARMER`, `WORKER`, `CONSUMER`, `EQUIPMENT_OWNER`) during onboarding or via the self-service role endpoint.
- Privileged roles (`MITRA_REP`, `ADMIN`) **must** be assigned by an authorized `ADMIN`.
- Normal signup and profile-update APIs (`POST/PATCH /api/v1/profiles/me`) must **never** allow users to grant themselves privileged roles.

### Role Identifiers (PostgreSQL `role_name` Enum Values)

| Display Name | Enum Code | Self-Selectable? | Phase |
| --- | --- | --- | --- |
| Farmer / Landowner | `FARMER` | Yes | MVP |
| Agricultural Worker | `WORKER` | Yes | MVP |
| Consumer | `CONSUMER` | Yes | MVP |
| Equipment Owner | `EQUIPMENT_OWNER` | Yes | Phase 2 |
| MITRA Representative | `MITRA_REP` | No (Admin-assigned) | Phase 3 |
| Admin | `ADMIN` | No (Seeded / Admin-assigned) | MVP |

---

## 2. Detailed Role Capabilities & Restrictions

### Farmer / Landowner (`FARMER`)
- **Can do:**
  - Create, edit, and close their own agricultural job postings.
  - View applicants for their own jobs and accept or reject applications.
  - Create, update, and archive their own produce/product listings.
  - View incoming orders for their own products (Phase 2).
  - Search and request bookings for farming equipment (Phase 2).
  - Leave ratings and reviews for workers, equipment, or transactions (Phase 2).
  - Post in community discussions, view government schemes, open MITRA support tickets, and use the AI assistant (Phase 3).
- **Restricted from:**
  - Editing or deleting another farmer's jobs or products.
  - Viewing applications submitted to another farmer's job postings.
  - Approving equipment bookings owned by others.
  - Assigning privileged roles or accessing Admin/MITRA management tools.

### Agricultural Worker (`WORKER`)
- **Can do:**
  - Create and update their own worker profile (bio, experience, expected daily wage, availability status, service radius).
  - Add or remove their own skills from the shared skills catalog.
  - Browse and filter open agricultural job postings.
  - Apply to open jobs and withdraw their own pending applications.
  - View the status of their own applications.
  - Leave reviews after completed work (Phase 2).
  - Participate in community discussions, browse government schemes, and raise MITRA support tickets (Phase 3).
- **Restricted from:**
  - Viewing other workers' job applications.
  - Changing the acceptance/rejection status of their own application (only the job's `FARMER` owner can do that).
  - Posting jobs or produce listings unless they also hold the `FARMER` role.
  - Modifying the master `skills` catalog directly.

### Consumer (`CONSUMER`)
- **Can do:**
  - Browse, search, and filter active produce/product listings.
  - Place and view their own orders and cancel pending orders (Phase 2).
  - Rate and review purchased products (Phase 2).
  - Browse government schemes or community posts (Phase 3).
- **Restricted from:**
  - Creating, editing, or deleting product listings (unless they also hold `FARMER`).
  - Viewing other consumers' orders or personal delivery addresses.
  - Posting jobs, applying as a worker, or listing equipment without those roles.

### Equipment Owner (`EQUIPMENT_OWNER`) *(Phase 2)*
- **Can do:**
  - Create, update, toggle availability, and remove their own equipment listings (tractors, harvesters, pumps, etc.).
  - View booking requests for their own equipment and approve, reject, mark active, or complete them.
  - Review renters after completed bookings.
- **Restricted from:**
  - Editing or deleting another owner's equipment.
  - Viewing or approving booking requests for someone else's equipment.
  - Accessing Admin or MITRA-only workflows.

### MITRA Representative (`MITRA_REP`) *(Phase 3)*
MITRA (support centre) representatives assist rural users—especially those with limited digital literacy—with platform onboarding, support requests, and scheme guidance.
- **Can do:**
  - View and manage support tickets assigned to themselves or their assigned MITRA centre(s).
  - Update ticket status (`OPEN` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`) and add resolution notes.
  - View public user/scheme/job/product data needed to guide users.
  - Assist with publishing or updating verified local notices (if enabled later).
- **Restricted from:**
  - Assigning `ADMIN` or `MITRA_REP` roles.
  - Deleting users, orders, or platform-wide records.
  - Accessing support tickets belonging to unrelated MITRA centres (unless escalated by an Admin).

### Admin (`ADMIN`)
- **Can do:**
  - Manage user accounts (view, verify, deactivate/reactivate accounts for abuse prevention).
  - Grant or revoke any role (including `MITRA_REP` and `ADMIN`).
  - Manage master lookup catalogs (`skills`, `product_categories`).
  - Manage `government_schemes` and `mitra_centres` / `mitra_assignments` (Phase 3).
  - Moderate reported content (jobs, products, equipment, reviews, community posts).
- **Restricted from:**
  - Viewing raw user passwords (handled strictly by Supabase Auth).
  - Performing destructive actions without explicit audit logging (planned for production hardening).

---

## 3. Permission Summary Matrix

Legend: **Own** = only records owned by this user · **Assigned** = records assigned to this rep/centre · **Yes** = permitted · **Read** = read-only · **No** = denied

| Action / Resource | `FARMER` | `WORKER` | `CONSUMER` | `EQUIPMENT_OWNER` | `MITRA_REP` | `ADMIN` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Manage own profile & roles (public) | Own | Own | Own | Own | Own | Yes |
| Assign `MITRA_REP` / `ADMIN` roles | No | No | No | No | No | Yes |
| Manage master `skills` / `categories` | Read | Read | Read | Read | Read | Yes |
| Manage worker profile & skills | No | Own | No | No | No | Moderate |
| Browse open jobs | Yes | Yes | Read | Read | Read | Yes |
| Create / edit / close job postings | Own | No | No | No | No | Moderate |
| Apply to jobs / withdraw application | No | Own | No | No | No | No |
| Accept / reject job applications | Own job | No | No | No | No | No |
| Browse active products | Yes | Yes | Yes | Yes | Yes | Yes |
| Create / edit / archive products | Own | No | No | No | No | Moderate |
| Place & view orders *(Phase 2)* | Seller view (Own) | No | Own | No | No | Yes |
| List / manage equipment *(Phase 2)* | Read | Read | Read | Own | Read | Moderate |
| Request equipment booking *(Phase 2)* | Own | No | No | Own* | No | No |
| Approve / reject booking *(Phase 2)* | No | No | No | Own equip | No | No |
| Create reviews *(Phase 2)* | Own | Own | Own | Own | No | Moderate |
| Community posts & comments *(Phase 3)* | Own | Own | Own | Own | Own | Moderate |
| View government schemes *(Phase 3)* | Read | Read | Read | Read | Read | Yes (CRUD) |
| Manage MITRA centres *(Phase 3)* | Read | Read | Read | Read | Assigned | Yes |
| Handle support tickets *(Phase 3)* | Own | Own | Own | Own | Assigned | Yes |

*\*An `EQUIPMENT_OWNER` who also rents another owner's equipment can book if allowed by policy or if they also hold `FARMER`.*

---

## 4. Enforcement Rule (Defense in Depth: Backend + RLS)

Every protected endpoint will enforce authorization at **both** the application layer and the database layer:

1. **Authentication middleware (`requireAuth`)**: Verifies the Supabase JWT and loads `req.user` (including `id` and current `roles[]` from the database—never trusting roles sent in the request body).
2. **Role authorization middleware (`requireRole(...allowedRoles)`)**: Confirms `req.user.roles` contains at least one permitted role. If not → `403 Forbidden`.
3. **Resource ownership check (inside backend service)**: Confirms the user owns or is assigned to the target record (e.g., `job.posted_by_id === req.user.id`, `product.seller_id === req.user.id`, or `ticket.assigned_rep_id === req.user.id`). If not → `403 Forbidden`.
4. **PostgreSQL Row Level Security (RLS) on Supabase**: Enabled alongside backend authorization as a database-level safety net so direct queries using the public Supabase anon key cannot bypass ownership or role rules (e.g., scoping user-owned rows to `auth.uid()` and blocking unauthenticated writes to privileged tables like `user_roles`).

> **Privilege Escalation Guard:** `POST /api/v1/profiles/me` and `POST /api/v1/profiles/me/roles` validate requested roles against an explicit Zod allow-list (`FARMER | WORKER | CONSUMER | EQUIPMENT_OWNER`). `PATCH /api/v1/profiles/me` rejects or ignores any role fields completely.
