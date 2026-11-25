# Meeting attendance import — title + two-step Check Server

- **Id:** TICK-063
- **Status:** done
- **Repos:** WORK
- **Opened:** 2026-11-25
- **Finished:** 2026-11-25
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-028** / **NOTE-032** · mirrors **TICK-060** / **TICK-061** · earlier attendance import **TICK-029** / **TICK-036**

## Goal

Align meeting attendance import with employee import: optional title (master select), Correct/Incorrect local check, then Check Server for already-attending duplicates before import.

## Scope

- [x] Optional `title` column (CSV/Excel/UI/template); verification-only; title master Select (no free typing); unmatched flagged
- [x] Myanmar label **ဂုဏ်ပုဒ်**; template title dropdown from active titles
- [x] Step 1 `/meeting/:id/attendance-import`: Correct / Incorrect; local completeness (incl. file focal duplicates); no Import; **Check Server** with correct rows only; hint text
- [x] Step 2 `/meeting/:id/attendance-import-check-server`: Ready vs Already attending; frozen buckets until Check again; Import Ready only; dirty gates; no Back button; short subtitle `ရှိပြီး {{count}} · file`
- [x] Check-server hint; missing-employee copy uses **တာဝန်းထမ်းဆောင်ဆဲ**; no `ဝန်ထမ်း: …` under Name

## Out of scope

- Storing import title/name on attendance rows (still focal + remark only)
- Importing / updating Already attending rows

## Done when

- [x] User cannot import from step 1; must Check Server then Import Ready (valid, not already attending)
- [x] Title chosen from master list; Incorrect rows blocked from Check Server
- [x] Editing on Check Server requires Check again before Import
