# Meeting: Docker migrate + WSO2 login harden

- **Id:** MEET-032
- **Date:** 2026-12-01
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-067** done
- **Note:** NOTE-036
- **Tickets:** **TICK-067**
- **Context:** After Compose (**TICK-066**) and OIDC cutover (**TICK-065**), fresh Docker DB failed migrations; login/API auth needed WSO2 attribute + token-type config.

## Notes

- Fresh DB: auto-migrations assumed prior local schema (`FK_employee_master_title`, `title_master`, etc.). Hardened with `IF EXISTS` / create-before-FK / ordered category link.
- Image must ship `res/seed` or ADMIN role never appears → relationship seed fails.
- ID token `iss` uses public host + org path (`localhost:9054/t/.../o/...`); accept both origins × path variants.
- WSO2 often puts user UUID into `username`/`preferred_username` (= `sub`) until User Attributes map real Username — HLU rejects that by design.
- Opaque access tokens → org introspect 401; **fix in WSO2: Access Token = JWT** (confirmed working). Code keeps introspect/userinfo fallback only as safety net.
- Profile: enable First Name / Last Name / Full Name on **hlumm** as `given_name` / `family_name` / `name`. Upsert-by-`sub` + field sync already implemented — configure IdP only.

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D96 | Prefer WSO2 JWT access tokens over opaque + introspect for API bearer. | yes |
| D97 | Never store OIDC `sub` / echoed UUID as `user_master.username`. | yes (extends D90) |
| D98 | Ship `res/seed` in the API image; `res/import` is optional samples. | yes |
| D99 | Fresh-DB migrations must be idempotent (`IF EXISTS` / create missing masters). | yes |
| D100 | WSO2 Full Name → `name`, First/Last → `given_name`/`family_name`; sync into `user_master` on login (existing code). | yes |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Migrate harden + seed in image + auth/issuer/username + WSO2 JWT token type | draungminoo | **TICK-067** |
