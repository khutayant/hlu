# Employee list — signature column label + open signatures dialog

- **Id:** TICK-062
- **Status:** done
- **Repos:** WORK
- **Opened:** 2026-11-25
- **Finished:** 2026-11-25
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-027** / **NOTE-031** · **TICK-057** · **TICK-058**

## Goal

Clarify the employee list signature column copy and open the shared signatures viewer from that cell.

## Scope

- [x] Column title: mm `လက်မှတ်` / en `Signature` (was “ရှိ/မရှိ” / “Sign exists”)
- [x] Cell values: mm `ရှိ` / `မရှိ` (en Yes / No)
- [x] Click cell → `useEmployeeSignatureEditor().openView` (`လက်မှတ်များ — {title} {name}`)
- [x] View dialog: no footer Close/Cancel (`actions: null`); close via X
- [x] On signature save from that flow, reload employee list (`hasSignature`)

## Out of scope

- Filtering list by signature presence
- Inline signature preview in the table cell

## Done when

- [x] Column/copy match mm request
- [x] Click opens signatures dialog; list refreshes after save
- [x] View dialog has no cancel/close footer button
