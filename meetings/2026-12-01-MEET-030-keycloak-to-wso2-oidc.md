# Meeting: Keycloak → WSO2 OIDC (HLUMM)

- **Id:** MEET-030
- **Date:** 2026-12-01
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-065** done
- **Note:** NOTE-034
- **Tickets:** **TICK-065**
- **Context:** Cut over IdP from Keycloak to local WSO2 IS; product apps live under org **HLUMM**, not Super.

## Notes

- Use HLUMM org discovery + **hlumm** OIDC app (delete leftover **HLU Work**).
- Local identity key is WSO2 `sub` → `user_master.idpSubject`; sync username/email/names; do not touch employee.
- Logout must end WSO2 SSO (`prompt=login` + RP logout); login state must survive server restart.

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D89 | Drop Keycloak completely; auth = WSO2 IS OIDC (Auth Code + PKCE) against **HLUMM** / **hlumm**. | locked |
| D90 | `user_master.idpSubject` = OIDC `sub` (source of truth for link). Update username/email/firstName/lastName from IdP; never store `sub` as username; never mutate employee. | locked |
| D91 | App logout clears WSO2 browser SSO (`oidc/logout` + `prompt=login` on next authorize). | locked |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Server/Work WSO2 cutover + auth hardening | draungminoo | **TICK-065** |
