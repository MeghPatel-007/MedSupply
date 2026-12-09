# MedSupply

> **AI Medicine Supply Intelligence for regional hospital networks**
> *Stockout forecasting, expiry waste projection, FEFO redistribution, and human-approved procurement in one staff workspace.*

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16.5.1-black.svg)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688.svg)](https://fastapi.tiangolo.com/)
[![Better Auth](https://img.shields.io/badge/Auth-Better_Auth-black.svg)](https://better-auth.com/)
[![Docker](https://img.shields.io/badge/Deploy-Vercel_%2B_Render-blue.svg)](https://vercel.com/)

---

## 30-Second Elevator Pitch

Regional hospitals hold stock that another facility needs, while fragmented inventory views hide shortages and near-expiry batches. Spreadsheet triage is slow, and a generic AI chat interface has no inventory context: it cannot say which batch expires first, what a transfer does to the donor's Safety Stock, or whether an order is already covered by a delivery in transit.

**MedSupply** is a deterministic supply-intelligence workspace. It forecasts demand and expiry risk across a fixed 3-facility, 3-medicine network, ranks feasible **Lateral Transfers** and **Procurement Orders**, explains every recommendation, and changes simulated inventory only after authorized staff approval.

![MedSupply network forecast dashboard](docs/dashboard.png)

---

## Live Demo

- **Web app:** <https://medsupply-rho.vercel.app>
- **Staff login:** <https://medsupply-rho.vercel.app/login>
- **AI engine:** <https://medsupply-engine.onrender.com> (`/health`, `/docs`)

All demo accounts use the password `medsupply-demo`. See [Demo staff](#demo-staff).

This is a deterministic portfolio demo, not a clinical or purchasing system. The network is fixed to Facilities A, B, and C and Medicines X, Y, and Z.

---

## Key Features

1. **Predictive stockout intelligence (FR-1):** `Days of Inventory Remaining` per facility and medicine against supplier lead time plus buffer, with a Surge Multiplier for what-if scenarios.
2. **Expiry waste intelligence (FR-2):** per-batch usable units and projected waste, using the minimum usable shelf life before expiry.
3. **FEFO redistribution (FR-3):** ranked Lateral Transfers that respect donor Safety Stock, cold-chain compatibility, and transit shelf-life loss.
4. **Procurement netting (FR-4):** reorder point with order quantity that nets out Pipeline Inventory, projected waste, and recommended transfer inflows.
5. **Explanation before action (FR-5):** every alert and recommendation carries structured Why, Affected, and Expected outcome fields.
6. **Human-approved changes:** authorized staff approve transfers and orders; the workspace re-analyzes with the mutated snapshot and resets on reload.
7. **Role and facility scoping:** Regional Supply Coordinator across the network, Facility Pharmacist limited to their own facility.
8. **Data-dense, accessible cockpit:** KPI band, forecast table, DOI chart with post-pipeline cover, keyboard-operable tabs, and motion that respects `prefers-reduced-motion`.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Client["Staff Client (Browser)"]
        UI["Hero, Login, Dashboard (React 19 / Next.js 16)"]
        State["Simulation state in the browser tab"]
    end

    subgraph Server["Next.js Runtime"]
        BFF["BFF routes: /api/baseline, /api/analyze, /health"]
        Auth["Better Auth engine (SQLite)"]
        Scope["Role and facility authorization"]
    end

    subgraph Engine["Stateless AI Engine"]
        API["FastAPI: /health, /baseline, /analyze"]
        Rules["Forecaster, optimizer, explainer"]
    end

    UI <-->|HTTP / RSC| BFF
    UI --> State
    BFF -->|server-side fetch| API
    API --> Rules
    UI --> Auth
    Auth --> Scope
    Scope --> BFF
```

- **Next.js (`web/`)** serves the Hero Landing (`/`), staff login (`/login`), and dashboard (`/dashboard`). Its BFF routes proxy requests to the Python engine.
- **FastAPI (`ai_engine/`)** is stateless. `GET /health`, `GET /baseline`, and `POST /analyze` return validated JSON. The Next.js app exposes the public readiness route at `/health`.
- **Better Auth + SQLite** handle demo staff sessions. SQLite is local to each running instance; it is not a shared or managed database.
- **Simulation state** stays in browser memory. Approvals change the current tab's batch quantities or Pipeline Inventory. Reloading or resetting restores the deterministic baseline.

---

## User Journey

```
1. Open the workspace  ──▶  2. Sign in as staff  ──▶  3. Read the forecast  ──▶  4. Approve an action
   (/)                        (/login)                  (/dashboard)              (/dashboard)
```

1. **Landing:** product framing and the entry point to staff login.
2. **Sign in:** a demo account establishes a session and its role/facility scope.
3. **Diagnose:** KPI band, forecast table, and DOI chart show stockout risks, expiry waste risk, and pipeline cover.
4. **Act:** inspect the structured explanation, then approve a transfer or order, or raise the Surge Multiplier to test a scenario.

---

## Forecast and Optimization Rules

1. Predicted daily demand is `D_pred = recent_daily_demand × trend × SurgeMultiplier`.
2. `Days of Inventory Remaining` is `DOI = on_hand / max(D_pred, epsilon)`. Stockout risk is flagged when `DOI <= lead_time + buffer_days`.
3. Batch usable consumption is `min(quantity, D_pred × max(0, days_to_expiry - E_min_usable))`; the remainder is projected waste.
4. A Lateral Transfer cannot reduce donor stock below Safety Stock. Cold-chain compatibility is checked at both facilities. A batch must retain at least `transit_days + E_min_usable` shelf life.
5. Transfer recommendations sort by recipient urgency, expiry waste prevented, then shortest distance. Approval draws batches FEFO and subtracts transit days from transferred shelf life.
6. Procurement uses `ROP = D_pred × lead_time + Safety Stock`. Order quantity nets out Pipeline Inventory, projected waste, and recommended transfer inflows.
7. Every alert and recommendation includes structured Why, Affected, and Expected outcome fields.

---

## Quick Start (Local Setup)

### Prerequisites

- **Node.js:** 24.x
- **Python:** 3.13+
- **npm**
- **Docker** (only for the container workflow)

### 1. Start the AI engine

From the repository root:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-dev.txt
uvicorn ai_engine.main:app --host 127.0.0.1 --port 8000
```

On macOS or Linux, activate the environment with `source .venv/bin/activate` instead.

### 2. Start the web app

In another terminal:

```powershell
cd web
npm ci
Copy-Item .env.example .env.local
```

Set `BETTER_AUTH_SECRET` in `web/.env.local` to a long random value. Then run:

```powershell
npm run dev
```

Open `http://localhost:3000`. The first auth request migrates the local SQLite database and seeds the four demo accounts. Keep `.env.local` and SQLite files out of version control.

---

## Demo Staff

All demo accounts use password `medsupply-demo`:

| Role | Email |
| --- | --- |
| Regional Supply Coordinator | `coordinator@medsupply.demo` |
| Facility A Pharmacist | `pharmacist.a@medsupply.demo` |
| Facility B Pharmacist | `pharmacist.b@medsupply.demo` |
| Facility C Pharmacist | `pharmacist.c@medsupply.demo` |

A Facility Pharmacist defaults to their assigned facility and can approve only actions involving that facility. The Regional Supply Coordinator can approve across the network.

---

## Verification & Testing

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd web
npm run typecheck
npm run lint
npx vitest run --maxWorkers=1
npm run build
```

Current result on `main`:

| Suite | Result |
| --- | --- |
| `pytest` (engine, forecast, optimization) | 50 passed |
| `vitest` (UI, auth seams, BFF) | 38 passed in 10 files |
| `tsc --noEmit` | clean |
| `eslint` | clean |
| `next build` | clean |
| Docker build + container smoke | `/health`, `/` return 200 |

The Vitest suite tests the UI and Better Auth seams while stubbing engine HTTP responses. The `--maxWorkers=1` option avoids worker-start timeouts on constrained machines; it does not change test coverage.

---

## Technology Stack

| Layer | Technologies |
| ----- | ------------ |
| **Web framework** | Next.js 16.5.1 (App Router, Turbopack, standalone output) |
| **Language** | TypeScript 5 (strict), React 19 |
| **Styling** | Tailwind CSS v4, custom design tokens, Sonner toasts |
| **Engine** | FastAPI 0.165, Pydantic 2, NumPy, Uvicorn |
| **Auth** | Better Auth with SQLite (`node:sqlite`) and signed session cookie cache |
| **Data** | Deterministic baseline in code; browser-held simulation state |
| **Testing** | Vitest 5 + Testing Library, pytest |
| **Packaging** | Docker single image, Cloud Run compatible; deployed on Vercel + Render |

---

## Repository Structure

```text
MedSupply/
├── ai_engine/               # Stateless FastAPI engine
│   ├── main.py              # /health, /baseline, /analyze
│   ├── config.py            # Network defaults for thresholds and surge
│   ├── baseline.py          # Deterministic 3x3 network data
│   ├── network.py           # Road distances and transit days
│   ├── planning.py          # Planning thresholds and Reorder Point
│   ├── forecaster.py        # FR-1 demand, DOI, batch projection
│   ├── fefo.py              # First-Expired, First-Out batch draws
│   ├── transfer_candidates.py # FR-3 donor/recipient candidates and ranking
│   ├── transfers.py         # FR-3 greedy allocation of candidates
│   ├── procurement.py       # FR-4 order sizing with transfer netting
│   ├── explainer.py         # Structured Why / Affected / Outcome
│   └── schemas.py           # Request and response contracts
├── web/                     # Next.js app
│   ├── app/                 # Landing, login, dashboard, BFF routes
│   ├── components/          # Dashboard slices and UI primitives
│   ├── lib/                 # Engine client, auth, session, workspace derivations
│   ├── public/              # Icons and web app manifest
│   └── tests/               # Vitest suites
├── docs/
│   ├── PRD.md               # Product requirements
│   ├── DESIGN.md            # Design tokens and layout system
│   ├── SHARED-UNDERSTANDING.md # Spec contract and ticket graph
│   ├── adr/                 # Architecture decision records
│   └── agents/              # Agent workflow conventions
├── scripts/                 # Container smoke check
├── tests/                   # pytest suites
├── Dockerfile               # Single-image web + engine
├── start.sh                 # Runs Uvicorn and the Next.js server
├── render.yaml              # Render blueprint for the engine
└── README.md
```

---

## Documentation Index

- :book: [**Product requirements**](docs/PRD.md) — scope, personas, and functional requirements.
- :triangular_ruler: [**Design system**](docs/DESIGN.md) — tokens, typography, and layout rules.
- :jigsaw: [**Shared understanding**](docs/SHARED-UNDERSTANDING.md) — spec contract and ticket graph.
- :scroll: [**Architecture decisions**](docs/adr/) — stateless engine, Better Auth with local SQLite.
- :test_tube: [**Glossary**](GLOSSARY.md) — domain language used in code and UI copy.
- :wrench: [**Contributing**](CONTRIBUTING.md) — workflow, commit rules, and scope boundaries.
- :lock: [**Security policy**](SECURITY.md) — reporting and accepted limitations.
- :handshake: [**Code of conduct**](CODE_OF_CONDUCT.md) — expected behavior in project spaces.

---

## Deploy: Vercel (web) and Render (engine)

The Next.js app and the Python engine deploy as two services. Both free tiers work for this demo.

### Engine on Render

1. In Render, choose **New → Blueprint** and select this repository. `render.yaml` creates the `medsupply-engine` Python service on the free plan, generates an `AI_ENGINE_TOKEN`, requires it for data endpoints, and health-checks `/health`.
2. After the first build, copy the service URL, for example `https://medsupply-engine.onrender.com`, and copy the generated `AI_ENGINE_TOKEN` from the Render environment settings.

Render free instances sleep after 15 idle minutes, so the first request after a pause can take about a minute. The BFF routes allow 60 seconds for that wake-up. Starting the engine directly instead: build with `pip install -r requirements.txt`, start with `uvicorn ai_engine.main:app --host 0.0.0.0 --port $PORT`.

### Web on Vercel

1. In Vercel, import this repository.
2. Set **Root Directory** to `web`. Vercel detects Next.js; no build command or output setting changes.
3. Add environment variables for the Production environment:
   - `BETTER_AUTH_SECRET`: a long random value.
   - `BETTER_AUTH_URL`: the Vercel deployment URL, for example `https://medsupply-rho.vercel.app`.
   - `AI_ENGINE_URL`: the Render service URL from above.
   - `AI_ENGINE_TOKEN`: the exact generated token from the Render service.
4. Deploy, open `/login`, and sign in with a demo account.

The engine keeps `/health` public for Render probes. Direct `/baseline` and `/analyze` requests require the shared bearer token; the Next.js BFF adds it server-side. Rotate the token in both services together.

Vercel functions can write only to `/tmp`, so each instance seeds its own SQLite file at `<tmp>/medsupply/auth.sqlite`. Better Auth's signed session cookie cache carries the staff session across instances, so a login stays valid when a request lands on a fresh instance. Each cold start re-runs the idempotent migrate-and-seed step.

### Single container (Cloud Run)

Set `BETTER_AUTH_SECRET` to a long random value and `BETTER_AUTH_URL` to the deployed service URL. Then:

```sh
docker build -t medsupply .
docker run --rm -p 8080:8080 \
  -e BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
  -e BETTER_AUTH_URL="http://localhost:8080" \
  medsupply
```

The container runs Uvicorn on `127.0.0.1:8000` and the Next.js standalone server on `0.0.0.0:${PORT:-8080}`. `/health` proxies the Python readiness response; `/` serves the landing page. The engine token is optional on this private loopback connection. Run the repeatable smoke check with `sh scripts/smoke-container.sh`.

---

## Security & Disclosure

- **Credential safety:** `BETTER_AUTH_SECRET`, `AUTH_DB_PATH`, and `AI_ENGINE_URL` are server-side only and never bundled into client assets. `.env` files are git-ignored; `.env.example` holds dummies.
- **Vulnerability reporting:** see [SECURITY.md](SECURITY.md) for private disclosure.
- **Accepted limits:** demo passwords are published on purpose, simulation state is not persisted, and each serverless instance owns its own SQLite file.

---

## Assumptions and Limits

- Facility, medicine, demand, distance, and lead-time data are deterministic demo inputs; there is no CSV import or custom network management.
- Browser-held simulation state is not persisted across reloads or shared between users or instances.
- SQLite is local to a process. This demo does not provision Postgres, synchronize sessions across instances, or integrate supplier systems.
- Procurement and transfer actions are recommendations that staff approve in the simulation. The app does not place real orders or move physical inventory.
- The AI engine has no mutable process state and never executes an action.

---

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before opening a pull request.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Acknowledgements

- **Vercel** for the web deployment target.
- **Render** for the free Python service hosting the engine.
- **FastAPI**, **Next.js**, **Better Auth**, and **Tailwind CSS** for the foundations.
