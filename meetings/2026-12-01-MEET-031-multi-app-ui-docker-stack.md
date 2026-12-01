# Meeting: Multi-app UI folders + Docker IdP/API/DB

- **Id:** MEET-031
- **Date:** 2026-12-01
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-066** done
- **Note:** NOTE-035
- **Tickets:** **TICK-066**
- **Context:** After WSO2 cutover (**TICK-065**), wire multi-SPA static layout and a deployable Compose stack.

## Notes

- Publish targets: `ui/hlu`, `ui/hluwork`; Nest serves `./ui/{app}/`.
- Docker ports: IdP **9054**, Postgres **9055**, API **9056**.
- Backup volumes: `hlu-pgdata`, `hlu-data`; IdP persistence via `hlu-idp-data` (repository). Separate DBs later optional for WSO2 JDBC.
- Env: no fallback for DB credentials in Compose — missing vars error.

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D92 | One volume per concern: pgdata / server files / idp repository — do not share `hlu-data` with Postgres or WSO2. | yes |
| D93 | Host ports 9054 (IdP), 9055 (Postgres), 9056 (API). | yes |
| D94 | Replace `DATABASE_URL` with discrete `DATABASE_*` fields. | yes |
| D95 | Nest UI routes use `:app` params; SPAs live under `ui/{app}/`. | yes |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Implement publish paths, Nest static, Compose + IdP | draungminoo | **TICK-066** |
