# Meeting: Summary download MM label + module-gate audit

- **Id:** MEET-029
- **Date:** 2026-11-25
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-064** done
- **Note:** NOTE-033
- **Tickets:** **TICK-064**
- **Context:** Follow-on polish after attendance import tracking (**TICK-063**); hub module-gate review.

## Notes

- Shorten summary DOCX download button MM copy.
- Confirmed which authenticated routes stay outside `ModuleGate`.

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D87 | Summary download button MM: **အနှစ်ချုပ် ဒေါင်းလုဒ်** (drop အစီရင်ခံစာ from the button only). | locked |
| D88 | `/`, `/test`, `/profile` do **not** require module gates (intentional). Admin / Staff / Masters / Meeting remain gated. | locked |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Update `downloadDocx` MM locale | draungminoo | **TICK-064** |
