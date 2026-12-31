# Frontend

Vantage's pages: React, TypeScript, Vite, TanStack Router and Query, Tailwind. Caddy serves the built app and passes `/api` on to the backend.

| Command | What it does |
| -- | -- |
| `npm ci` | installs the packages |
| `npm run dev` | live reload; `docker compose up` in the repository root does this with the API beside it, on http://localhost:8200 |
| `npm run api` | makes the API client in `src/api/generated.ts` from the contract |
| `npm test` | unit tests, no server needed |
| `npm run lint`, `npm run format`, `npm run build` | what CI checks |

Every part a page is built from is shown live at http://localhost:8200/design, with the colours, the type and the tooltips.

Browser tests of the running app are in [e2e/](../e2e). The folders and the rules of the code are in [AGENTS.md](AGENTS.md), the look and the wording in [docs/design.md](../docs/design.md).
