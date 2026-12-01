# Meeting: System user audit + Salin township

- **Id:** MEET-033
- **Date:** 2026-12-02
- **Attendees:** draungminoo
- **Status:** done
- **Note:** NOTE-037
- **Tickets:** TICK-068, TICK-069
- **Context:** Need a non-WSO2 actor for audit `createdBy` (make NOT NULL); add Salin to Magway seed.

## Notes

- System user is **not** an IdP user — only for `createdBy` / unattended writes
- Id = `AppEnv.ZERO_UUID`; username `system`; idpSubject `local:system` (login blocked)
- Distinct from `SYSTEM_ADMIN_USERNAME` (WSO2 user that gets ADMIN role on login)
- `migration:ts:auto` briefly dropped `createdBy` defaults; restored via manual migration; entity default kept in sync so auto-gen does not drop again

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| 1 | System user id = `AppEnv.ZERO_UUID` (env is source of truth) | yes |
| 2 | `createdBy` NOT NULL with DB default = system user | yes |
| 3 | Salin township seed: code `SALIN`, focalPrefix `SL` | yes |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Implement system user + createdBy NOT NULL | draungminoo | TICK-068 |
| Add Salin to Magway township seed | draungminoo | TICK-069 |
