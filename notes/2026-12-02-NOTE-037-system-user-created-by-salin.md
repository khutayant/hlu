# Discussion: System user audit + Salin township

- **Id:** NOTE-037
- **Date:** 2026-12-02
- **Meeting:** MEET-033
- **Status:** done
- **Tickets:** TICK-068, TICK-069
- **Context:** Local system actor for non-nullable `createdBy`; Magway Salin seed.

## Notes

- Migrations: `1795700000000` (system user + backfill + NOT NULL), `1796144661786` neutralized no-op, `1796200000000` restore defaults
- App: `ensureSystemUser` before seed; `auditUserId`; `CreatedByAuditSubscriber`
- Seed: Salin between Pauk and Saw in `magway-townships.upsert.json`

## Decisions

| # | Decision |
| --- | --- |
| 1 | Do not invent a second UUID constant — use `AppEnv.ZERO_UUID` |
| 2 | Keep DB `createdBy` DEFAULT even though app fills via subscriber/helper |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| (done) System user + createdBy | draungminoo | TICK-068 |
| (done) Salin seed | draungminoo | TICK-069 |
