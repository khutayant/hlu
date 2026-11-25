# Meeting: Employee import two-step + title / master selects

- **Id:** MEET-026
- **Date:** 2026-11-25
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-060**, **TICK-061** done
- **Note:** **NOTE-030**
- **Tickets:** **TICK-060**, **TICK-061**
- **Context:** Continue employee import UX; align Check Server with master data before create.

## Notes

- Import becomes two pages: local Correct/Incorrect, then Check Server New/Existing.
- Import action lives only on Check Server (New rows); step 1 only opens Check Server.
- New/Existing classification is frozen after each check; edits mark dirty and require Check again before Import.
- Position / township / title on Check Server use selects against active masters; unmatched shows error UI.
- Sample file is Excel with dropdowns (CSV upload still supported).

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D75 | Two-step import: Correct/Incorrect then Check Server (New/Existing); Import only on step 2 for New. | locked |
| D76 | Server classification frozen until Check again; dirty disables Import and enables Check again. | locked |
| D77 | Title optional on import; resolve by `titleName` on server like position/township names. | locked |
| D78 | Template download is `.xlsx` with dropdowns for gender, title, township, position. | locked |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Two-step Check Server + Import New | draungminoo | **TICK-060** |
| Title column + master selects + Excel template | draungminoo | **TICK-061** |
