# Security Policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x (current `main`) | Yes |
| Anything older | No |

## Reporting a vulnerability

Do not open a public issue for a security problem.

Use GitHub's private reporting flow: go to the **Security** tab of this repository and choose **Report a vulnerability**. If that is unavailable, email meghpatel0009@gmail.com with:

- The affected route, file, or dependency.
- Steps to reproduce, or a proof of concept.
- The impact you believe it has.
- Any suggested fix.

You can expect an acknowledgement within a few days. Please give time for a fix before public disclosure.

## Scope

MedSupply is a deterministic portfolio demo with a fixed 3-facility, 3-medicine network. Useful reports include:

- Auth bypass, session forgery, or privilege escalation between the two staff roles.
- Facility-scope bypass: a Facility Pharmacist approving or reading actions outside their facility.
- Request validation gaps in the Next.js BFF routes (`web/app/api/*`) that reach the engine or crash the server.
- Secret leakage into client bundles or logs.
- Injection or denial of service in the engine request path.

## Known, accepted limitations

These are documented design choices, not vulnerabilities:

- Demo accounts share one published password (`medsupply-demo`) and are seeded on purpose.
- Simulation state and approvals live in the browser tab and reset on reload.
- On serverless hosting each instance keeps its own SQLite file, and staff sessions are carried by a signed cookie cache. This trades server-side revocation for portability; do not use this auth setup for real patient or staff data.
- The engine is stateless and never executes an action; it returns recommendations only.

## Secrets handling

`BETTER_AUTH_SECRET`, `AUTH_DB_PATH`, `AI_ENGINE_URL`, and `AI_ENGINE_TOKEN` stay in `.env` files or the host's environment. Never commit them. `.env` and `.env.*` are ignored; `.env.example` holds dummies only.

The Render engine blueprint generates `AI_ENGINE_TOKEN` and requires it on `/baseline` and `/analyze`; `/health` remains public for health checks. Configure the same token in Vercel so the server-side BFF can call the engine. A missing token fails closed on Render.
