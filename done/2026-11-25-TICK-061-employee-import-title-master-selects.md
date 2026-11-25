# Employee import — title column + master selects + Excel template

- **Id:** TICK-061
- **Status:** done
- **Repos:** WORK | SERVER
- **Opened:** 2026-11-25
- **Finished:** 2026-11-25
- **Creator:** draungminoo
- **Assignee:** draungminoo
- **Related:** **MEET-026** / **NOTE-030** · **TICK-060** · **TICK-022** / **TICK-023**

## Goal

Add optional `title` to employee import, validate title/township/position against active masters on Check Server, and ship an Excel template with dropdowns.

## Scope

- [x] Import column `title` (CSV/Excel + step 1 table/edit/detail/help)
- [x] Create/update API: `titleName` resolve by exact active name (and `title` alias); client sends `titleName`
- [x] Check Server: Select for title / township / position; unmatched → error cell + alert popover to pick valid value
- [x] Template download → `.xlsx` with list validation for gender, title, township, position (from active masters)
- [x] en/mm: `titleNotFound`, `townshipNotFound`, `positionNotFound`, template download failure

## Out of scope

- Making title required
- Case-insensitive master name match
- Parsing `.xlsx` upload (CSV upload remains)

## Done when

- [x] Title flows through import → create via `titleName`
- [x] Unmatched title/township/position block valid import until fixed
- [x] Template Excel offers dropdowns for those fields
