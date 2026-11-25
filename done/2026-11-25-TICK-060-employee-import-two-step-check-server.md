# Employee import — two-step Correct/Incorrect + Check Server

- **Id:** TICK-060
- **Status:** done
- **Repos:** WORK | SERVER
- **Opened:** 2026-11-25
- **Finished:** 2026-11-25
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-026** / **NOTE-030** · follows employee import CSV work · **TICK-061**

## Goal

Split employee CSV import into two steps: local Correct vs Incorrect, then Check Server (New vs Existing) before importing.

## Scope

- [x] Step 1 `/staff/employee/import`: Correct / Incorrect filters; remove Import button; **Check Server** only
- [x] Step 2 `/staff/employee/import/check-server`: correct rows only; New (focal not in DB) vs Existing; Import New rows
- [x] Frozen New/Existing buckets until **Check again**; Check again enabled only when dirty; Import disabled while dirty
- [x] Editable cells on Check Server; multi-select remove; sticky Status; content holder styling
- [x] Tab-scoped error count with checkbox to show error rows only
- [x] Initial server focal check on landing; no auto-check on field edit

## Out of scope

- Importing / updating Existing employees from Check Server (New only for now)
- Extra server validation beyond focal-no existence check

## Done when

- [x] User cannot import from step 1; must Check Server then Import New
- [x] Editing fields does not reclassify New/Existing until Check again
- [x] Dirty gates Check again / Import as specified
