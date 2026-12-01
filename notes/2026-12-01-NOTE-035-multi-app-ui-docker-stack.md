# Discussion: Multi-app UI publish + Docker stack

- **Id:** NOTE-035
- **Date:** 2026-12-01
- **Meeting:** MEET-031
- **Status:** tracked; **TICK-066** done · follow-on **TICK-067** / **NOTE-036** (migrate on start, seed in image, fresh-DB migrations)
- **Tickets:** **TICK-066** · **TICK-067**
- **Context:** Static multi-app layout and local/prod-ish Compose after **TICK-065**.

## Notes

- **Publish:** `hlu` → `hlu-server/ui/hlu`; `hlu-work` → `hlu-server/ui/hluwork` (`publish:patch` / version scripts).
- **Serve:** `ui/:app` + `ui/:app/{*pathname}`; `{app}` was wrong under Nest 12 path-to-regexp (optional literal). Fixed to `:app`.
- **DB env:** `DATABASE`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_HOST`, `DATABASE_PORT`.
- **Compose** (`hlu-server/docker/`): `hlu-idp` (`wso2/wso2is:7.3.0`, `9054:9443`, volume `hlu-idp-data`), `hlu-postgres` (`9055`), `hlu-server` (`9056`, `hlu-data` → `/data`).
- **WSO2 in Docker:** server uses `WSO2_BASE_URL=https://hlu-idp:9443`; browser console/myaccount on `https://localhost:9054`.
- **Backup:** `hlu-pgdata` + `hlu-data` (+ `hlu-idp-data` for IdP filesystem/repository); also keep `docker/.env` secrets.

## Decisions

| # | Decision |
| --- | --- |
| D92 | Separate volumes for Postgres, server files, IdP repository. |
| D93 | Ports 9054 / 9055 / 9056. |
| D94 | Discrete `DATABASE_*` env vars. |
| D95 | Multi-app under `ui/{app}/` with `:app` routes. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Ship layout + Compose | draungminoo | **TICK-066** |
