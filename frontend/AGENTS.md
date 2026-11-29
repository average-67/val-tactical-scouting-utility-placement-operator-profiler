# AGENTS.md (frontend)

React and TypeScript web app built with Vite and TanStack Router.

## Structure

- `src/routes/` contains the TanStack Router routes.
- `src/api/generated.ts` is generated from `contract/openapi.json` with `npm run api`; do not edit it by hand.
- `src/lib/` contains shared utilities; `src/main.tsx` is the app entry point.

## Conventions

- Keep coach-facing numbers paired with their `x/n rounds` sample size.
- Use original visuals and assets; follow the Riot IP and asset guidance in the root `AGENTS.md` and `docs/requirements.md`.

## Commands

Run from `frontend/`: `npm ci` · `npm run dev` · `npm run api` · `npm run lint` · `npm run build` · `npm test`
