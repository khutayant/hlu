# Discussion: Employee list signature column + dialog

- **Id:** NOTE-031
- **Date:** 2026-11-25
- **Meeting:** **MEET-027**
- **Status:** tracked; **TICK-062** done
- **Tickets:** **TICK-062**
- **Context:** Employee list `/staff/employee`; reuse `useEmployeeSignatureEditor`.

## Notes

- Locales: `employeePage.columns.signExists` / `signExistsYes` / `signExistsNo`.
- Tag is clickable; `openView({ employeeId, employee, onSaved → reloadKey })`.
- `openView` customDialog sets `actions: null` so the default Close button is hidden.

## Decisions

| # | Decision |
| --- | --- |
| D79 | Column `လက်မှတ်`; values `ရှိ` / `မရှိ`. |
| D80 | Click opens signatures view; no footer cancel/close. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Implement list column + dialog UX | draungminoo | **TICK-062** |
