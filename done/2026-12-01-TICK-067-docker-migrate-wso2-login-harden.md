# Docker migrate green + WSO2 login harden

- **Id:** TICK-067
- **Status:** done
- **Repos:** SERVER
- **Opened:** 2026-12-01
- **Finished:** 2026-12-01
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-032** / **NOTE-036** · follows **TICK-066** (Compose) + **TICK-065** (WSO2 OIDC)

## Goal

Get a fresh Docker Postgres through all TypeORM migrations and seed, then make WSO2 org login + API bearer auth reliable (username claims, multi-issuer, JWT access tokens).

## Scope

- [x] Entrypoint `migration:run` before Nest start; `--no-cache` rebuild guidance in `docker/README.md`
- [x] Fresh-DB migration hardening: `DROP CONSTRAINT IF EXISTS`; create `title_master` + `titleId` before FK; safe township/position/category FK renames; `categoryId` add after rename migration
- [x] `COPY res` into image so `res/seed/**` runs (ADMIN role + masters); `res/import` is samples only
- [x] Auth: accept browser (`localhost:9054`) and in-network (`hlu-idp:9443`) issuer path variants
- [x] Username: never store `sub` as username; map WSO2 username URIs; reject UUID-echoed username; email last resort
- [x] Userinfo: accept JSON or signed JWT responses
- [x] Opaque-token introspect: Basic (+ form) client auth; userinfo fallback if org introspect denied
- [x] **WSO2 console (preferred):** `hlumm` access token type **JWT**; User Attributes Username/Email requested — verified working
- [x] **WSO2 User Attributes (profile):** First Name → `given_name`, Last Name → `family_name`, Full Name → `name` (no server code change; existing upsert uses these)
- [x] Confirm login upsert: find by OIDC `sub` → `user_master.idpSubject`; create if missing; update username / email / firstName / lastName (already in `AuthService.upsertUserFromToken`)

## Out of scope

- Automating WSO2 org/`hlumm` bootstrap in Compose
- Stripping introspect/userinfo fallbacks (kept as safety net after JWT config)
- Production TLS / hosted IdP
- New display-name column (UI still builds display name from firstName + lastName)

## Done when

- [x] Empty `hlu-pgdata` applies all 25 migrations; seeds insert ADMIN + modules
- [x] Login resolves real username (e.g. `hluadmin`); API auth works with JWT access tokens
- [x] Profile claims mapped in WSO2; login syncs names/email/username by `idpSubject`
