# Local system user + createdBy NOT NULL

- **Id:** TICK-068
- **Status:** done
- **Repos:** SERVER
- **Opened:** 2026-12-02
- **Finished:** 2026-12-02
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-033** / **NOTE-037** · audit columns **TICK-024**

## Goal

Introduce a local (non-WSO2) system user for audit `createdBy`, and make `createdBy` non-nullable on all base entities.

## Scope

- [x] `AppEnv.ZERO_UUID` as source of truth for system user id
- [x] Startup `ensureSystemUser` (username `system`, idpSubject `local:system`) before data seed
- [x] Block WSO2 login for `local:system`
- [x] `auditUserId` helper + create paths fall back to `ZERO_UUID`
- [x] TypeORM `CreatedByAuditSubscriber` fills missing `createdBy`
- [x] Entity `createdBy` NOT NULL + DB default `ZERO_UUID`
- [x] Migration backfill all 22 tables; restore default after bad auto-migration drop
- [x] Data seed sets `createdBy` when omitted

## Out of scope

- Making `updatedBy` NOT NULL
- FK from `createdBy` → `user_master`
- Changing `SYSTEM_ADMIN_USERNAME` (IdP admin) behavior

## Done when

- [x] System user row exists at startup with id `ZERO_UUID`
- [x] No null `createdBy` in DB; column NOT NULL + default on all audit tables
- [x] Unattended creates (seed / permission seed) get system user as creator
