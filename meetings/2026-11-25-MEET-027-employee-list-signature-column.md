# Meeting: Employee list signature column + dialog

- **Id:** MEET-027
- **Date:** 2026-11-25
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-062** done
- **Note:** **NOTE-031**
- **Tickets:** **TICK-062**
- **Context:** Follow-on to shared signature editor (**TICK-057** / **TICK-058**); employee list UX.

## Notes

- Rename signature column and yes/no labels for Burmese clarity.
- Cell click opens the same “View Signatures” dialog used elsewhere.
- Hide default dialog footer on that viewer (X only).

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D79 | Employee list signature column: title `လက်မှတ်`; values `ရှိ` / `မရှိ`. | locked |
| D80 | Click signature cell opens shared signatures view dialog; no footer cancel/close. | locked |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Column copy + click → openView; footer null | draungminoo | **TICK-062** |
