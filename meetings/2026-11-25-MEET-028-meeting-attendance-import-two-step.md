# Meeting: Attendance import — title + two-step Check Server

- **Id:** MEET-028
- **Date:** 2026-11-25
- **Attendees:** draungminoo
- **Status:** tracked; **TICK-063** done
- **Note:** NOTE-032
- **Tickets:** **TICK-063**
- **Context:** Mirror employee import two-step (**TICK-060** / **TICK-061**) on meeting attendance import.

## Notes

- Add title (ဂုဏ်ပုဒ်) as optional verification column with master picker.
- Split flow: Correct/Incorrect → Check Server (Ready vs Already attending) → Import Ready only.
- UX polish: step hints, short check-server subtitle, wording for missing active staff.

## Decisions

| # | Decision | Lock |
| --- | --- | --- |
| D81 | Attendance import title is optional, verification-only; Select from title master (no manual type). | locked |
| D82 | Title UI/locale label is **ဂုဏ်ပုဒ်** (not ဘွဲ့). | locked |
| D83 | Step 1 Correct/Incorrect only; Check Server with correct rows; Import only on step 2 for Ready (not already attending). | locked |
| D84 | Check Server buckets frozen until Check again; Import disabled while dirty. | locked |
| D85 | No Back button on check-server; ribbon Close returns to step 1. | locked |
| D86 | Do not show matched `ဝန်ထမ်း: …` under Name on check-server. | locked |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| Title column + picker + two-step Check Server + copy | draungminoo | **TICK-063** |
