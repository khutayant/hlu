# Discussion: Docker migrate + WSO2 login harden

- **Id:** NOTE-036
- **Date:** 2026-12-01
- **Meeting:** MEET-032
- **Status:** tracked; **TICK-067** done
- **Tickets:** **TICK-067**
- **Context:** Follow-on to **TICK-066** / **TICK-065** — empty Postgres migrate loop + first successful `hluadmin` login with JWT access tokens.

## Notes

- **Migrate on start:** `docker/entrypoint.sh` → TypeORM `migration:run` then `node dist/src/main.js`. Force rebuild: `build --no-cache` + `up --force-recreate` when migration JS looks stale.
- **Fresh DB failures:** e.g. `DROP CONSTRAINT "FK_employee_master_title"` without `IF EXISTS`; missing `title_master` / `titleId`; `categoryId` FK before column exists. Fixed in `migrations/current/*`.
- **Seed:** `DataSeedingEngine` reads `res/seed/**/*.upsert.json`. Dockerfile `COPY res ./res`. Without it: `files=0`, ADMIN missing, admin relationship seed errors.
- **Issuers accepted:** discovery issuer + `WSO2_BASE_URL` origin and discovery (browser) origin × `/oauth2/token`, `/t/{tenant}/oauth2/token`, `/t/{tenant}/o/{org}/oauth2/token`.
- **Username:** prefer `preferred_username` / `username` / WSO2 claim URIs; drop values equal to `sub`; email last resort. Configure **hlumm → User Attributes → Username (+ Email)** with real values.
- **API auth:** set **hlumm → Protocol → Access Token → JWT**. Opaque introspect returned `AuthenticationHandler not found` / `Authorization failure` for the org app — avoid relying on it.
- **Profile attributes (hlumm → User Attributes):** First Name → `given_name`, Last Name → `family_name`, Full Name → `name`. Server already maps these; given/family preferred over splitting `name`. Work UI display name = firstName + lastName (else username).
- **Login upsert (existing):** lookup `user_master` by `idpSubject` (= OIDC `sub` / WSO2 user id, not OAuth client id). Missing → create; found → update username, email, firstName, lastName. No employee writes.

## Decisions

| # | Decision |
| --- | --- |
| D96 | WSO2 JWT access tokens for API bearer (not opaque + introspect). |
| D97 | Never persist `sub` as username. |
| D98 | `res/seed` required in image; `res/import` not required for seeding. |
| D99 | Migrations idempotent for empty Docker volumes. |
| D100 | WSO2 profile: Full Name → `name`, First/Last → `given_name` / `family_name`; no new HLU columns. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Implement + verify Docker migrate/seed + WSO2 JWT login | draungminoo | **TICK-067** |
