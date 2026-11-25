# Discussion: Employee import two-step + title / master selects

- **Id:** NOTE-030
- **Date:** 2026-11-25
- **Meeting:** **MEET-026**
- **Status:** tracked; **TICK-060**, **TICK-061** done
- **Tickets:** **TICK-060**, **TICK-061**
- **Context:** Follow-on to employee CSV import; Check Server vs DB focals; master-backed fields.

## Notes

- **Step 1** (`/staff/employee/import`): Correct vs Incorrect; ribbon **Check Server** (no Import). Passes correct rows via location state.
- **Step 2** (`/staff/employee/import/check-server`): `findExistingEmployeeFocalNos` → New / Existing tags frozen per row key until Check again. Import creates New valid rows only.
- **Dirty:** field edits set dirty → Check again on, Import off; successful check clears dirty.
- **UX:** content holder; editable cells; row multi-remove; sticky Status; error count for current tab + checkbox filter errors-only; Burmese summary copy (`အမှန်`, `အမှား`).
- **Masters:** title / township / position selects + not-found errors; Excel template lists from active APIs; server `titleName` on create/update (incl. upsert-by-focal TEMP path).

## Decisions

| # | Decision |
| --- | --- |
| D75 | Two-step import; Import only from Check Server for New. |
| D76 | Frozen New/Existing until Check again; dirty gates buttons. |
| D77 | Optional `title` / `titleName` resolve by active master name. |
| D78 | Template is Excel with dropdowns; CSV upload unchanged. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Two-step Check Server flow | draungminoo | **TICK-060** |
| Title + master selects + Excel template | draungminoo | **TICK-061** |
| Existing-row update/import from Check Server | draungminoo | (future) |
