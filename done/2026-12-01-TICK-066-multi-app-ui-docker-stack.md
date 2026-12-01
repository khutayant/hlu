# Multi-app UI publish paths + Docker stack (Postgres / server / WSO2)

- **Id:** TICK-066
- **Status:** done
- **Repos:** SERVER | UI | WORK
- **Opened:** 2026-12-01
- **Finished:** 2026-12-01
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-031** / **NOTE-035** · follows **TICK-065** (WSO2 auth)

## Goal

Publish each SPA into its own folder under `hlu-server/ui/{app}/`, serve them correctly from Nest, and add a Docker Compose stack for Postgres, API, and WSO2 IdP with clear volumes and host ports.

## Scope

- [x] `hlu` publish → `hlu-server/ui/hlu/`; `hlu-work` publish/version scripts → `hlu-server/ui/hluwork/`
- [x] Nest `AppController`: serve `/ui/:app` and `/ui/:app/{*pathname}` from `./ui/{app}/` (path-to-regexp `:app`, not `{app}`)
- [x] Migrate flat `ui/` assets into `ui/hlu/`; keep empty `ui/hluwork/` until publish
- [x] Split `DATABASE_URL` → `DATABASE` / `DATABASE_USERNAME` / `DATABASE_PASSWORD` (+ `HOST` / `PORT`)
- [x] Docker Compose under `hlu-server/docker/`: `hlu-idp` (WSO2 `:9054`), `hlu-postgres` (`:9055`), `hlu-server` (`:9056`)
- [x] Volumes: `hlu-pgdata`, `hlu-data` (server uploads), `hlu-idp-data` (WSO2 repository)
- [x] Fix hlu-work TypeScript blockers so `publish:patch` can build; published UI **1.0.10** / Work **0.0.2**

## Out of scope

- WSO2 JDBC against shared Postgres (IdP uses volume-backed repository / embedded store for now)
- Production TLS / private WSO2 registry images
- Automating WSO2 org/`hlumm` app bootstrap inside Compose

## Done when

- [x] `/ui/hlu/` and `/ui/hluwork/` resolve from `ui/hlu` / `ui/hluwork`
- [x] Publish scripts target those folders; Compose documents ports + required env (no silent DB defaults)
- [x] IdP service `hlu-idp` + volume `hlu-idp-data` on host **9054**
