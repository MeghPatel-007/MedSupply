# Product Requirements Document (PRD): Project MedSupply

**Document Status:** Ready for Implementation  
**Problem Statement:** The Last-Mile Healthcare Crisis — Preventing Essential Medicine Stockouts Before They Happen  
**Target Stack:** Next.js (TypeScript) + Python (FastAPI)  
**Deployment Target:** Single Google Cloud Run Service (`PORT` env var)  
**Repository Constraints:** Public GitHub repo, single branch (`main`), total repository size `< 10 MB`

---

## 1. Executive Summary & Product Vision

Healthcare facilities often face medicine stockouts not because medicines do not exist anywhere in the network, but because inventory visibility is fragmented, demand shifts are caught too late, near-expiry stock goes unused or wasted, and replenishment/redistribution is not coordinated proactively.

**Project MedSupply** is an AI-powered medicine supply intelligence platform that operates on digital inventory records, historical consumption logs, medicine batch expiry records, and simulated supply-chain data to **prevent stockouts before they occur**.

### Human-in-the-Loop Operating Principle
- The platform is a **decision-support and recommendation system**, not an autonomous physical restocker or automated purchasing bot.
- It predicts risks, identifies surplus/near-expiry inventory, ranks transfer and procurement options, and explains *why* risks arise.
- **Authorized personnel** (e.g., hospital pharmacists, regional supply coordinators) review recommendations and explicitly approve/trigger actions in the application, updating simulated inventory and workflow state.

---

## 2. Target Users & Core Workflows

### Primary Personas
1. **Facility / Hospital Pharmacist:** Monitors local stock runway (`DOI`), near-expiry batches, and incoming transfers or purchase orders.
2. **Regional / Network Supply Coordinator:** Oversees cross-facility balance (e.g., Facilities A, B, and C), reviews surplus-to-deficit transfer proposals, and authorizes stock movement or supplier procurement.

### End-to-End User Workflow
1. **Inspect Network & Facility Health:** View high-level KPIs and facility/medicine inventory across Facilities A, B, and C for Medicines X, Y, and Z.
2. **Detect Early Risks:** Identify medicines approaching stockout ahead of lead times and batches at risk of expiring before consumption.
3. **Simulate Scenarios ("What-If"):** Adjust demand surge multipliers or filter by facility/medicine to stress-test stockout and expiry outcomes.
4. **Review AI Decision Explanations:** Read structured explanations detailing root cause, affected facilities/medicines, and recommended mitigation actions.
5. **Approve & Execute Workflow Actions:** Approve recommended lateral transfers or trigger procurement orders, immediately reflecting updated stock levels, risk counts, and recommendation statuses.

---

## 3. Functional Requirements (Five Core Capabilities)

### FR-1: Predictive Stockout Intelligence
- Compute predicted daily demand $D_{\text{pred}}(f,m)$ from historical consumption, recent trend, and active surge multiplier:
  $$D_{\text{pred}}(f,m) = \bar{D}_{\text{recent}}(f,m) \cdot \tau(f,m) \cdot \text{SurgeMultiplier}$$
- Calculate **Days of Inventory Remaining ($\text{DOI}$)** for each facility $f$ and medicine $m$:
  $$\text{DOI}_{f,m} = \frac{I_{f,m}}{\max(D_{\text{pred}}(f,m), \epsilon)}$$
- Flag stockout risk when $\text{DOI}_{f,m} \le L_{f,m} + \text{BufferDays}$ (where $L_{f,m}$ is supplier/replenishment lead time), and surface estimated days until stockout.

### FR-2: Medicine Expiry Intelligence
- Track batch-level quantities $I_{f,m,b}$ and days until expiration $E_{f,m,b}$.
- Estimate usable consumption before expiry vs. projected waste (accounting for a minimum usability margin $E_{\text{min\_usable}}$):
  $$U_{\text{usable}} = \min\!\left(I_{f,m,b},\; D_{\text{pred}}(f,m) \cdot \max(0, E_{f,m,b} - E_{\text{min\_usable}})\right)$$
  $$W_{f,m,b} = \max\!\left(0,\; I_{f,m,b} - U_{\text{usable}}\right)$$
- Surface batches at risk of expiring before normal consumption so near-expiry usable stock can be prioritized for redistribution.

### FR-3: Smart Resource Redistribution
- Match donor facilities with surplus or near-expiry-risk stock against receiving facilities with predicted deficits.
- Enforce operational constraints on every transfer proposal:
  - Donor facility cannot be reduced below its safety stock threshold.
  - Candidate batch must have sufficient remaining shelf life for transit plus minimum usability buffer.
  - Cold-chain requirements must be respected if a medicine requires refrigeration.
- Rank transfer recommendations using urgency, expiry wastage prevented, and distance/transit cost.

### FR-4: Intelligent Procurement Planning
- Calculate reorder point ($\text{ROP}$) and recommended order quantity ($\text{OrderQty}$) when stock approaches reorder thresholds or deficits remain after transfers:
  $$\text{ROP}_{f,m} = D_{\text{pred}}(f,m) \cdot L_{f,m} + S_{\text{safe}}(f,m)$$
  $$\text{OrderQty}_{f,m} = \max\!\left(0,\; \left(D_{\text{pred}}(f,m) \cdot (L_{f,m} + \text{ReviewPeriod})\right) + S_{\text{safe}}(f,m) - \left(I_{f,m} + I_{\text{pipeline}} - W_{\text{projected}}\right)\right)$$
- Present clear order quantities, lead times, and rationale for authorized approval.

### FR-5: AI Decision Intelligence (Explanations)
- Generate concise, structured explanations for alerts, transfers, and procurement suggestions covering:
  - **Why** the shortage or risk is likely to occur (demand velocity, trend/surge, lead time, or expiry exposure).
  - **Which facilities and medicines** are affected.
  - **Which action** reduces the risk and what outcome it achieves.

---

## 4. Baseline Simulated Dataset & Core Scenario

The application ships with deterministic simulated data covering **Facility A**, **Facility B**, and **Facility C** across **Medicine X**, **Medicine Y**, and **Medicine Z**, including the baseline scenario:
- **Medicine X:** Facility A (`5` units, projected stockout in ~4 days), Facility B (`100` units, surplus with batch expiry risk), Facility C (`20` units).
- **Medicine Y:** Facility A (`80` units), Facility B (`10` units), Facility C (`15` units).
- **Medicine Z:** Facility A (`20` units), Facility B (`15` units), Facility C (`120` units).

Users can filter views, adjust demand surge parameters, and approve transfers or procurement actions during a session.

---

## 5. System Architecture & Deployment Specification

- **Frontend & BFF (`web/`):** Next.js (TypeScript) providing the interactive dashboard, charts/tables, filters, surge controls, approval actions, and API routes forwarding analysis requests to the Python engine.
- **AI & Optimization Engine (`ai_engine/`):** Python + FastAPI + Pydantic + NumPy exposing `/health` and `/analyze` (running internally on `127.0.0.1:8000`).
- **Single-Container Cloud Run Runtime:** One `Dockerfile` + `start.sh` launching FastAPI internally and Next.js on `0.0.0.0:${PORT:-8080}` so the entire app is served from a single Cloud Run URL.
- **Repository Hygiene:** Single `main` branch, total size `< 10 MB`, strict `.gitignore` excluding `node_modules/`, `.next/`, `.venv/`, `__pycache__/`, `.pytest_cache/`, build artifacts, `.env*`, and large datasets.

---

## 6. Non-Functional Requirements (Evaluation Alignment)

- **Code Quality:** Clean modular separation (`schemas.py`, `forecaster.py`, `optimizer.py`, `explainer.py`, `main.py` in Python; typed components/routes in TypeScript), clear naming, docstrings, and explicit error handling.
- **Security:** No hardcoded secrets or credentials; environment variables loaded via `process.env` / `os.getenv`; validated request schemas (`Pydantic` / TypeScript types); safe HTTP handling.
- **Efficiency:** Fast deterministic/vectorized calculations, minimal dependencies, lean Docker image, and fast `/health` readiness for Cloud Run.
- **Testing:** Automated unit/integration tests (`pytest` and TS tests) covering standard cases and edge cases (zero consumption, near-expiry batches, no surplus available, demand surges).
- **Accessibility:** Semantic HTML, keyboard-navigable controls, visible focus indicators, appropriate ARIA attributes, and text/icon labels paired with color status badges.

---

## 7. Milestones & Acceptance Criteria

1. **Repo & Engine Foundation:** Single `main` branch `< 10 MB`, `.gitignore` active, `ai_engine/` implementing FR-1 through FR-5, and `pytest` passing.
2. **Next.js Dashboard & Workflow:** UI displaying KPIs, stockout forecast, facility/medicine view, AI recommendations, surge/filter controls, and working transfer/procurement approvals wired to `/api/analyze`.
3. **Cloud Run Deployment & Documentation:** Single container builds and runs cleanly on Cloud Run (`$PORT`), `/health` and main UI return HTTP 200, and `README.md` documents vertical, approach/logic, how it works, and assumptions.