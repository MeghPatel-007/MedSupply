# Project MedSupply — Shared Understanding & Context

**Status:** Approved for Implementation (`Spec #1`, Tickets `#2`–`#7`)  
**Repository:** `https://github.com/MeghPatel-007/MedSupply` (single `main` branch, `< 10 MB`)  
**Figma Design Reference:** `https://www.figma.com/design/ypVrVx3Q4mYG8LSWWVbLro`  
**Related Docs:** [PRD.md](./PRD.md) · [DESIGN.md](./DESIGN.md) · [GLOSSARY.md](../GLOSSARY.md) · [ADR-0001](./adr/0001-stateless-ai-engine.md) · [ADR-0002](./adr/0002-better-auth-local-sqlite.md)

---

## 1. Product Vision & Scope

Project MedSupply is an AI-powered medicine supply intelligence platform that prevents essential medicine stockouts before they occur across a regional hospital network (**Facilities A, B, C** × **Medicines X, Y, Z**).

- **Human-in-the-Loop Principle:** The system predicts risks, identifies near-expiry waste, ranks lateral transfers and procurement orders, and explains *why*. Authorized staff must explicitly approve actions before stock or pipeline inventory updates.
- **Out of Scope:** External Postgres/Cloud SQL provisioning, multi-user real-time state sync, CSV upload or custom facility/medicine CRUD beyond the deterministic 3×3 network, and autonomous purchasing without human approval.

---

## 2. Settled Architecture & State Decisions

1. **Stateless AI Engine (`ai_engine/`, Python + FastAPI + Pydantic + NumPy):**
   - Pure and stateless (`GET /health`, `GET /baseline`, `POST /analyze`), running internally on `127.0.0.1:8000` (see [ADR-0001](./adr/0001-stateless-ai-engine.md)).
   - Single source of truth for the deterministic 3×3 baseline dataset (`GET /baseline`), calibrated around the **Medicine X** scenario (Facility A `5` units / `~4.0` days `DOI` stockout risk, Facility B `100` units with a near-expiry batch triggering waste risk + top-ranked transfer to A, Facility C `20` units stable), with **Medicine Y** (cold-chain required) and **Medicine Z** reacting dynamically to `Surge Multiplier` changes.
2. **Browser-Held Simulation State & Next.js BFF (`web/`, TypeScript):**
   - Next.js App Router proxies `GET /api/baseline` and `POST /api/analyze` to `ai_engine`.
   - Mutable simulation state (batch quantities, `Pipeline Inventory`, approved actions log) lives in the browser session with a **Reset Simulation** button that re-fetches `/api/baseline`.
3. **Authentication & Authorization (`better-auth` + Local SQLite):**
   - `better-auth` (`/api/auth/[...all]`) backed by a local SQLite database inside the container, auto-migrated and seeded on startup with demo staff accounts (`1` Regional Supply Coordinator + `3` Facility Pharmacists for Facilities A, B, C), reading `BETTER_AUTH_SECRET` from `process.env` (see [ADR-0002](./adr/0002-better-auth-local-sqlite.md)).
   - `/login` supports email/password sign-in/sign-up plus one-click Demo Staff Sign-In presets.
   - **Role & Facility Authorization:**
     - **Regional Supply Coordinator:** Full network visibility and approval authority across all facilities.
     - **Facility Pharmacist:** Defaults to their assigned facility and can only approve Lateral Transfers or Procurement Orders involving their facility (unrelated facility actions are disabled with an explanation).
4. **Single-Container Cloud Run Deployment:**
   - One `Dockerfile` combining Next.js `output: "standalone"` and a slim Python runtime, launched by `start.sh` (`uvicorn` on `127.0.0.1:8000` + Next.js on `0.0.0.0:${PORT:-8080}`).

---

## 3. Domain & Optimization Rules

- **FR-1 (Stockout Intelligence):** $D_{\text{pred}}(f,m) = \bar{D}_{\text{recent}}(f,m) \cdot \tau(f,m) \cdot \text{SurgeMultiplier}$; $\text{DOI}_{f,m} = I_{f,m} / \max(D_{\text{pred}}(f,m), \epsilon)$; flag stockout risk when $\text{DOI}_{f,m} \le L_{f,m} + \text{BufferDays}$.
- **FR-2 (Expiry Intelligence):** Track batch quantities $I_{f,m,b}$ and days to expiry $E_{f,m,b}$; project usable consumption vs. waste $W_{f,m,b}$ accounting for $E_{\text{min\_usable}}$.
- **FR-3 (FEFO Redistribution & Constraints):**
  - Enforce donor `Safety Stock` ($S_{\text{safe}}$), `has_cold_chain` compatibility on both donor and recipient when `requires_cold_chain` is true, and remaining batch shelf life $\ge \text{transit\_days} + E_{\text{min\_usable}}$.
  - Rank candidate Lateral Transfers deterministically by `(recipient_urgency, expiry_waste_prevented, -distance_km)`.
  - On approval, draw units **First-Expired, First-Out (FEFO)** from the donor's earliest-expiring usable batch, subtract `transit_days` (default `1` day) from transferred shelf life, and immediately update donor/recipient stock.
- **FR-4 (Procurement Netting):** Compute `ROP` and `OrderQty`, **netting out recommended lateral transfer inflows** so transfers and procurement do not double-order for the same shortage. On approval, add `OrderQty` to `Pipeline Inventory` (`I_pipeline`).
- **FR-5 (Explanations):** Every alert, transfer, and procurement recommendation surfaces a structured **Why / Affected / Outcome** explanation.

---

## 4. UI, Design System & Motion

- **3 Routes:**
  1. **Hero Landing (`/`):** Dark `Abyssal Ink` (`#222f30`) canvas, `ENTER WORKSPACE` + `40×40` `Bioluminescent Lime` (`#cef79e`) arrow CTA, 4-card capability Bento strip.
  2. **Staff Login (`/login`):** Centered `Paper` (`#ffffff`) Bento card on `Bone White` (`#f7f7f5`) with email/password + Demo Staff presets.
  3. **Bento Grid Dashboard (`/dashboard`):**
     - **Top Dark Band (`#222f30`):** Controls (`Surge Multiplier` slider `0.5x`–`3.0x`, Facility/Medicine filters, Role/Staff badge, Reset Simulation) + 4-column KPI Bento row.
     - **Bento Workspace (`#f7f7f5`):** Flat `1px` hairline-bordered (`#c9cbbe`) `Paper` (`#ffffff`) and `Tissue` (`#e7e8e1`) cards (`16–20px` radius, zero box-shadows) for Network Inventory & Stockout Forecast table, DOI Runway vs. Lead Time chart, AI Recommendations & Explanations, Approval Log + `Sonner` toasts, and a **Settings** view (Staff Profile, Authorization Scope, Better Auth Session/Sign Out, Theme toggle & Workspace Preferences).
- **Typography & Status Discipline:** Single-weight `400` `Aspekta`/`Inter Tight`/`Inter` for display/body + `Roboto Mono` (`400`) for labels, counters (`01 / 04`), and tabular metrics. Status badges stay monochrome + `#cef79e` dot, always paired with `lucide-react` icons and text labels.
- **Motion Polish:** Applied after core UI is built using Emil design-engineering skills (`prefers-reduced-motion` respected).

---

## 5. Testing Seams & Ticket Graph

- **Seams:**
  1. `ai_engine/` (`pytest` + FastAPI `TestClient`, no internal mocking).
  2. `web/` (`vitest` + React Testing Library at the UI + Better Auth + simulation state boundary, stubbing `/api/baseline` and `/api/analyze`).
  3. Container smoke (`Dockerfile` + `start.sh`, HTTP 200 on `/health` and `/`).
- **GitHub Tickets (under Spec `#1`):**
  - `#2` — Repo Foundation, AI Engine Forecast & Dashboard Forecast Slice *(no blockers)*
  - `#3` — FEFO Redistribution, Procurement Netting & AI Explanations *(blocked by `#2`)*
  - `#4` — Hero Landing & Better Auth Staff Login *(blocked by `#2`)*
  - `#5` — Interactive Approvals, Surge What-If & Sonner Feedback *(blocked by `#3`)*
  - `#6` — Role/Facility Authorization & Dashboard Settings *(blocked by `#4`, `#5`)*
  - `#7` — Emil Motion Polish, Accessibility Pass & Cloud Run Container *(blocked by `#6`)*
