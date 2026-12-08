# Better Auth with Local SQLite in Single-Container Cloud Run

Authentication and staff role/facility metadata use `better-auth` inside the Next.js App Router backed by a local SQLite database inside the container, auto-migrated and seeded on startup with demo Regional Coordinator and Facility Pharmacist accounts.

This keeps Cloud Run deployment single-container with zero external database dependencies, at the cost of user/session state being ephemeral across container restarts.
