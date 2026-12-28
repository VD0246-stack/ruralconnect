# RuralConnect — Entity-Relationship Diagram

> **Status:** Approved planning diagram (Step 3). Matches every table and relationship in [database-design.md](./database-design.md). Note: Final `reviews` table design is **deferred** until the reviews module begins (separate foreign-keyed tables such as `product_reviews` and `equipment_reviews` are currently preferred for referential integrity).

---

## 1. MVP ER Diagram (Phase 1)

Focuses on identity, multi-role support, worker skills, job postings, job applications, and produce listings.

```mermaid
erDiagram
    profiles {
        uuid id PK "Matches Supabase auth.users.id"
        varchar full_name
        varchar email UK "Nullable"
        varchar phone UK "Nullable"
        text avatar_url
        varchar village
        varchar district
        varchar state
        varchar preferred_language
        boolean is_verified
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    user_roles {
        uuid id PK
        uuid user_id FK
        enum role "role_name"
        uuid assigned_by_id FK "Nullable"
        timestamptz assigned_at
    }

    skills {
        uuid id PK
        varchar name UK
        varchar category
        timestamptz created_at
    }

    worker_profiles {
        uuid id PK
        uuid user_id FK,UK
        text bio
        smallint experience_years
        numeric expected_daily_wage
        enum availability_status
        smallint service_radius_km
        timestamptz updated_at
    }

    worker_skills {
        uuid id PK
        uuid worker_profile_id FK
        uuid skill_id FK
    }

    jobs {
        uuid id PK
        uuid posted_by_id FK
        varchar title
        text description
        varchar crop_type
        varchar location_village
        varchar location_district
        varchar location_state
        numeric wage_amount
        enum wage_unit
        smallint workers_needed
        date start_date
        date end_date
        enum status
        timestamptz created_at
        timestamptz updated_at
    }

    job_skills {
        uuid id PK
        uuid job_id FK
        uuid skill_id FK
    }

    job_applications {
        uuid id PK
        uuid job_id FK
        uuid worker_id FK
        text cover_note
        enum status
        timestamptz applied_at
        timestamptz updated_at
    }

    product_categories {
        uuid id PK
        varchar name UK
        varchar slug UK
    }

    products {
        uuid id PK
        uuid seller_id FK
        uuid category_id FK
        varchar title
        text description
        numeric price_per_unit
        enum unit
        numeric available_quantity
        date harvest_date
        varchar location_district
        varchar location_state
        text image_url
        enum status
        timestamptz created_at
        timestamptz updated_at
    }

    profiles ||--o{ user_roles : "holds"
    profiles |o--o{ user_roles : "assigns"
    profiles ||--o| worker_profiles : "has"
    worker_profiles ||--o{ worker_skills : "lists"
    skills ||--o{ worker_skills : "tagged in"
    profiles ||--o{ jobs : "posts"
    jobs ||--o{ job_skills : "requires"
    skills ||--o{ job_skills : "required by"
    jobs ||--o{ job_applications : "receives"
    profiles ||--o{ job_applications : "submits"
    profiles ||--o{ products : "sells"
    product_categories ||--o{ products : "classifies"
```

---

## 2. Full Planned ER Diagram (MVP + Phase 2 + Phase 3)

Shows how future commerce, equipment rentals, community discussions, MITRA support, and government schemes connect to the MVP core. *(Reviews tables are intentionally omitted here until finalized—separate FK-backed tables such as `product_reviews` and `equipment_reviews` are currently preferred.)*

```mermaid
erDiagram
    profiles {
        uuid id PK
        varchar full_name
        varchar district
        varchar state
    }

    products {
        uuid id PK
        uuid seller_id FK
        uuid category_id FK
        numeric price_per_unit
    }

    orders {
        uuid id PK
        uuid buyer_id FK
        enum status
        numeric total_amount
        text delivery_address
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        uuid seller_id FK
        numeric quantity
        numeric unit_price
        numeric subtotal
    }

    equipment {
        uuid id PK
        uuid owner_id FK
        varchar name
        varchar equipment_type
        numeric rate_per_day
        numeric rate_per_hour
        varchar location_district
        varchar location_state
        boolean is_available
    }

    equipment_bookings {
        uuid id PK
        uuid equipment_id FK
        uuid renter_id FK
        date start_date
        date end_date
        numeric total_price
        enum status
    }

    mitra_centres {
        uuid id PK
        varchar name
        text address
        varchar district
        varchar state
        varchar contact_phone
        varchar operating_hours
    }

    mitra_assignments {
        uuid id PK
        uuid centre_id FK
        uuid representative_id FK
        timestamptz assigned_at
    }

    support_tickets {
        uuid id PK
        uuid requester_id FK
        uuid centre_id FK "Nullable"
        uuid assigned_rep_id FK "Nullable"
        varchar subject
        text description
        text resolution_note
        enum status
    }

    community_posts {
        uuid id PK
        uuid author_id FK
        varchar title
        text body
        varchar topic
    }

    community_comments {
        uuid id PK
        uuid post_id FK
        uuid author_id FK
        text body
    }

    government_schemes {
        uuid id PK
        varchar title
        text summary
        text eligibility
        text benefits
        varchar state_scope
        text official_url
        boolean is_active
        vector embedding "Planned pgvector 768 dims"
    }

    profiles ||--o{ products : "sells"
    profiles ||--o{ orders : "places"
    orders ||--|{ order_items : "contains"
    products ||--o{ order_items : "ordered as"
    profiles ||--o{ order_items : "fulfills"

    profiles ||--o{ equipment : "owns"
    equipment ||--o{ equipment_bookings : "booked in"
    profiles ||--o{ equipment_bookings : "rents"

    mitra_centres ||--o{ mitra_assignments : "staffed by"
    profiles ||--o{ mitra_assignments : "assigned to"
    profiles ||--o{ support_tickets : "raises"
    mitra_centres |o--o{ support_tickets : "receives"
    profiles |o--o{ support_tickets : "handles"

    profiles ||--o{ community_posts : "authors"
    community_posts ||--o{ community_comments : "has"
    profiles ||--o{ community_comments : "writes"
```

---

## 3. Reading Cardinality Notation

| Symbol | Meaning | Example |
| --- | --- | --- |
| `||--o{` | One to zero-or-many | One `profiles` user can post zero or many `jobs` |
| `||--|{` | One to one-or-many | One `orders` record must contain at least one `order_items` row |
| `||--o|` | One to zero-or-one | One `profiles` user has zero or one `worker_profiles` record |
| `|o--o{` | Zero-or-one to zero-or-many | One `mitra_centres` row (optional) receives zero or many `support_tickets` |
