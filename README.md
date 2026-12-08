# MedSupply

MedSupply is an AI-powered medicine supply intelligence demo for a regional network of three facilities and three medicines. It predicts stockout and expiry risks, ranks feasible Lateral Transfers and Procurement Orders, and requires authorized staff approval before changing simulated inventory.

## Product vertical

Regional hospitals often hold stock that another facility needs, while fragmented inventory views hide shortages and near-expiry batches. MedSupply brings stockout forecasting, expiry waste projections, FEFO redistribution, procurement netting, and role-scoped approvals into one staff workspace.

This is a deterministic portfolio demo, not a clinical or purchasing system. The network is fixed to Facilities A, B, and C and Medicines X, Y, and Z.

## How it works

- **Next.js (`web/`)** serves the Hero Landing (`/`), staff login (`/login`), and dashboard (`/dashboard`). Its BFF routes proxy requests to the Python engine.
- **FastAPI (`ai_engine/`)** is stateless. `GET /health`, `GET /baseline`, and `POST /analyze` return validated JSON. The Next.js app exposes the public readiness route at `/health`.
- **Better Auth + SQLite** handle demo staff sessions. SQLite is local to each running container instance; it is not a shared or managed database.
- **Simulation state** stays in browser memory. Approvals change the current tab's batch quantities or Pipeline Inventory. Reloading or resetting restores the deterministic baseline.

### Forecast and optimization rules

1. Predicted daily demand is `D_pred = recent_daily_demand × trend × SurgeMultiplier`.
2. Days of Inventory Remaining is `DOI = on_hand / max(D_pred, epsilon)`. Stockout risk is flagged when `DOI <= lead_time + buffer_days`.
3. Batch usable consumption is `min(quantity, D_pred × max(0, days_to_expiry - E_min_usable))`; the remainder is projected waste.
4. A Lateral Transfer cannot reduce donor stock below Safety Stock. Cold-chain compatibility is checked at both facilities. A batch must retain at least `transit_days + E_min_usable` shelf life.
5. Transfer recommendations sort by recipient urgency, expiry waste prevented, then shortest distance. Approval draws batches FEFO and subtracts transit days from transferred shelf life.
6. Procurement uses `ROP = D_pred × lead_time + Safety Stock`. Order quantity nets out Pipeline Inventory, projected waste, and recommended transfer inflows.
7. Every alert and recommendation includes structured Why, Affected, and Expected outcome fields.

See [docs/PRD.md](docs/PRD.md), [docs/DESIGN.md](docs/DESIGN.md), [GLOSSARY.md](GLOSSARY.md), and [the ADRs](docs/adr/) for product requirements, design tokens, domain language, and settled decisions.

## Demo staff

All demo accounts use password `medsupply-demo`:

| Role | Email |
| --- | --- |
| Regional Supply Coordinator | `coordinator@medsupply.demo` |
| Facility A Pharmacist | `pharmacist.a@medsupply.demo` |
| Facility B Pharmacist | `pharmacist.b@medsupply.demo` |
| Facility C Pharmacist | `pharmacist.c@medsupply.demo` |

A Facility Pharmacist defaults to their assigned facility and can approve only actions involving that facility. The Regional Supply Coordinator can approve across the network.

## Run locally

Requirements: Node.js 24+, npm, Python 3.13+, and Docker for the container workflow.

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

## Verify

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd web
npm run typecheck
npm run lint
npx vitest run --maxWorkers=1
npm run build
```

The Vitest suite tests the UI and Better Auth seams while stubbing engine HTTP responses. The `--maxWorkers=1` option avoids worker-start timeouts on constrained machines; it does not change test coverage.

## Build and run the Cloud Run container

Set `BETTER_AUTH_SECRET` to a long random value and `BETTER_AUTH_URL` to the deployed service URL. Then:

```sh
docker build -t medsupply .
docker run --rm -p 8080:8080 \
  -e BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
  -e BETTER_AUTH_URL="http://localhost:8080" \
  medsupply
```

The container runs Uvicorn on `127.0.0.1:8000` and the Next.js standalone server on `0.0.0.0:${PORT:-8080}`. `/health` proxies the Python readiness response; `/` serves the landing page. Cloud Run should provide a stable `BETTER_AUTH_SECRET` and the service's public `BETTER_AUTH_URL`.

Run the repeatable container smoke check from the repository root with `sh scripts/smoke-container.sh`. It builds the image and checks `/health` and `/`.

## Deploy: Vercel (web) and Render (engine)

The Next.js app and the Python engine deploy as two services. Both free tiers work for this demo.

### Engine on Render

1. In Render, choose **New → Blueprint** and select this repository. `render.yaml` creates the `medsupply-engine` Python service on the free plan and health-checks `/health`.
2. After the first build, copy the service URL, for example `https://medsupply-engine.onrender.com`.

Render free instances sleep after 15 idle minutes, so the first request after a pause can take about a minute. The BFF routes allow 60 seconds for that wake-up. Starting the engine directly instead: build with `pip install -r requirements.txt`, start with `uvicorn ai_engine.main:app --host 0.0.0.0 --port $PORT`.

### Web on Vercel

1. In Vercel, import this repository.
2. Set **Root Directory** to `web`. Vercel detects Next.js; no build command or output setting changes.
3. Add environment variables for the Production environment:
   - `BETTER_AUTH_SECRET`: a long random value.
   - `BETTER_AUTH_URL`: the Vercel deployment URL, for example `https://medsupply.vercel.app`.
   - `AI_ENGINE_URL`: the Render service URL from above.
4. Deploy, open `/login`, and sign in with a demo account.

Vercel functions can write only to `/tmp`, so each instance seeds its own SQLite file at `<tmp>/medsupply/auth.sqlite`. Better Auth's signed session cookie cache carries the staff session across instances, so a login stays valid when a request lands on a fresh instance. Each cold start re-runs the idempotent migrate-and-seed step.

## Assumptions and limits

- Facility, medicine, demand, distance, and lead-time data are deterministic demo inputs; there is no CSV import or custom network management.
- Browser-held simulation state is not persisted across reloads or shared between users or Cloud Run instances.
- SQLite is local to a container instance. This demo does not provision Postgres, synchronize sessions across instances, or integrate supplier systems.
- Procurement and transfer actions are recommendations that staff approve in the simulation. The app does not place real orders or move physical inventory.
- The AI engine has no mutable process state and never executes an action.
