# Contributing to MedSupply

Thanks for taking a look. MedSupply is a deterministic portfolio demo, so the bar for a change is: it keeps the demo honest, and it keeps the suites green.

## Before you start

1. Read [README.md](README.md) for setup, and [GLOSSARY.md](GLOSSARY.md) for the domain language. Use the glossary terms in code, UI copy, and commit messages: `Days of Inventory Remaining`, `batch`, `Pipeline Inventory`, `Lateral Transfer`, `Procurement Order`.
2. Read the settled decisions in [docs/adr/](docs/adr/) before changing the engine contract, the auth model, or the state model.
3. Check [docs/PRD.md](docs/PRD.md) for the requirement you are touching.

## Scope boundaries

These are deliberate, not missing features. Do not add them without a decision record:

- No Postgres or shared database. Demo auth data is SQLite, local to the process.
- No CSV upload, no custom facility or medicine CRUD.
- No multi-user real-time sync. Simulation state lives in the browser tab.
- No autonomous purchasing. Staff approve every transfer and order.

## Development workflow

```powershell
# Engine
.\.venv\Scripts\python.exe -m pytest -q

# Web
cd web
npm run typecheck
npm run lint
npx vitest run --maxWorkers=1
npm run build
```

Run all five before opening a pull request. The Vitest `--maxWorkers=1` option avoids worker-start timeouts on constrained machines; it does not change coverage.

## Commit messages

Conventional Commits, one logical change per commit, each independently revertible. Keep a change and its tests in the same commit.

```
feat(web): add pending actions KPI
fix(engine): net pipeline inventory against procurement
docs: document Vercel and Render deployment
```

## Pull requests

- Describe the user-visible change and the requirement or issue it serves.
- State what you verified, with the commands you ran.
- Keep unrelated refactors out of the diff.
- Add or update tests for new branches, parsers, money-like math, and auth or authorization paths.
- Match the existing structure: engine logic in `ai_engine/`, UI in `web/components/dashboard/`, engine access through `web/lib/engine.ts`.

## Code style

- TypeScript strict mode, ESLint clean. Mirror the surrounding file instead of introducing new patterns.
- Python follows the existing module layout and type hints in `ai_engine/`.
- Comments explain why, not what. Keep existing comments unless the change makes them wrong.
- Respect `prefers-reduced-motion` in anything that animates.

## Reporting bugs and security issues

Open a GitHub issue for defects and feature requests. For security problems, follow [SECURITY.md](SECURITY.md) instead of filing a public issue.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
