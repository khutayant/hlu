# Discussion: Attendance import — title + two-step Check Server

- **Id:** NOTE-032
- **Date:** 2026-11-25
- **Meeting:** MEET-028
- **Status:** tracked; **TICK-063** done
- **Tickets:** **TICK-063**
- **Context:** Same pattern as employee import (**NOTE-030** / **TICK-060**–**061**) applied to `/meeting/:id/attendance-import`.

## Notes

- **Step 1** (`attendance-import`): load Excel/CSV; Correct vs Incorrect for completion/correctness (required name/focal, file duplicates, title master match); hint: data completion and correctness; **Check Server** only.
- **Step 2** (`attendance-import-check-server`): resolve against meeting + employees; **Ready** vs **Already attending**; Import Ready valid rows; Check again when dirty; subtitle `ရှိပြီး {{count}} · file`; server hint on validity/duplication.
- Title: optional column + Excel list validation; edit/table use Select; unmatched CSV values flagged until picked.
- Missing employee MM: **တာဝန်းထမ်းဆောင်ဆဲ** (not အသက်ဝင်).

## Decisions

| # | Decision |
| --- | --- |
| D81 | Title optional, verification-only; master Select only. |
| D82 | Label **ဂုဏ်ပုဒ်**. |
| D83 | Two-step; Import Ready only after Check Server. |
| D84 | Frozen buckets + dirty gates. |
| D85 | No Back on check-server. |
| D86 | No matched-name under Name column. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Implement attendance import two-step + title UX | draungminoo | **TICK-063** |
