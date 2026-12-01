# Replace Keycloak with WSO2 OIDC (HLUMM / hlumm)

- **Id:** TICK-065
- **Status:** done
- **Repos:** SERVER | WORK
- **Opened:** 2026-12-01
- **Finished:** 2026-12-01
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-030** / **NOTE-034** · supersedes IdP portion of **TICK-007**

## Goal

Drop Keycloak completely. Authenticate HLU Work (and shared server auth) via WSO2 IS OIDC against the **HLUMM** organization app **hlumm**. Link local users by WSO2 subject (`idpSubject`); sync username/email/name from IdP; never touch employee rows.

## Scope

- [x] Server: `WSO2_*` env, org discovery, Auth Code + PKCE, JWT/opaque access tokens (introspection), ID-token login claims
- [x] Rename `user_master.keycloakId` → `idpSubject` + migration
- [x] Upsert by `idpSubject` only; update username/email/firstName/lastName from claims (never use `sub` as username); enrich via userinfo / WSO2 claim URIs; safe empty JSON handling
- [x] Signed login `state` (PKCE survives restarts); accept org + root issuers
- [x] Logout: revoke refresh + RP-initiated WSO2 `oidc/logout`; authorize uses `prompt=login`
- [x] Work UI: WSO2 sign-in/callback/session (`idToken` for logout); remove Keycloak copy
- [x] WSO2 console: create **hlumm** app; delete **HLU Work**; Protocol (Code/Refresh/PKCE/JWT/redirects/logout URLs); Username attribute requested; org branding (logo/text)
- [x] Login card: no in-card logo (brand color on CTA only)

## Out of scope

- Migrating historical Keycloak `sub` values to WSO2 subjects (users re-link on first WSO2 login)
- Changing employee master / employee↔user FK flows
- Production WSO2 TLS / hosted logo URLs beyond local `hlu-server/ui` assets

## Done when

- [x] Keycloak env/scripts/UI paths removed; login uses WSO2 HLUMM/`hlumm`
- [x] Local user found by `idpSubject`; profile fields sync without writing WSO2 id into `username`
- [x] Logout then login requires credentials again (no silent SSO skip)
