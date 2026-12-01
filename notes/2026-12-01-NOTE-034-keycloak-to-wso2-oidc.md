# Discussion: Keycloak → WSO2 OIDC (HLUMM)

- **Id:** NOTE-034
- **Date:** 2026-12-01
- **Meeting:** MEET-030
- **Status:** tracked; **TICK-065** done · follow-on **TICK-067** / **NOTE-036** (JWT access token + username attributes)
- **Tickets:** **TICK-065** · **TICK-067**
- **Context:** Replaces Keycloak login from **TICK-007** for Work/server.

## Notes

- **Env:** `WSO2_BASE_URL` / `TENANT` / `ORG_ID` / `CLIENT_ID` / `CLIENT_SECRET` / redirect + login (post-logout) URIs / `TLS_INSECURE` for local.
- **Migration:** `keycloakId` → `idpSubject` (`ManualKeycloakToIdpSubject1795600000000`).
- **Auth:** signed PKCE `state` JWT; multi-issuer verify; userinfo + WSO2 claim URI normalize; empty JSON bodies tolerated.
- **WSO2 console:** org branding; **hlumm** Protocol (Code/Refresh/PKCE/JWT access token/callbacks/login logout URLs); Username + Email + First/Last/Full Name (`given_name`/`family_name`/`name`) attributes; **HLU Work** app removed. See **NOTE-036** / **D100**.
- **Work:** callback/session/`idToken`; login CTA brand color; no logo inside login card.

## Decisions

| # | Decision |
| --- | --- |
| D89 | WSO2 only; Keycloak removed. |
| D90 | Link by `idpSubject`; sync profile fields; no employee writes; no `sub` as username. |
| D91 | Full logout + forced interactive login. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Implement cutover | draungminoo | **TICK-065** |
