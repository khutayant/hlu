# Discussion: Summary download MM label + module-gate audit

- **Id:** NOTE-033
- **Date:** 2026-11-25
- **Meeting:** MEET-029
- **Status:** tracked; **TICK-064** done
- **Tickets:** **TICK-064**
- **Context:** After **TICK-063**; copy tweak on reports summary + route gate review on hlu-work hub.

## Notes

- **Locale:** `meetingReportsPanel.summary.downloadDocx` → `အနှစ်ချုပ် ဒေါင်းလုဒ်`.
- **Module gates (hlu-work `home.routes.tsx`):**
  - Ungated (auth only): `/`, `/test`, `/profile` (+ section)
  - Gated: Admin → `ADMIN_SYSTEM`; Staff → `EMPLOYEE_MANAGEMENT_SYSTEM`; Masters → `MASTER_MANAGEMENT_SYSTEM`; Meeting → `MEETING_AND_ATTENDANCE_MANAGEMENT_SYSTEM`

## Decisions

| # | Decision |
| --- | --- |
| D87 | Button MM shortened to **အနှစ်ချုပ် ဒေါင်းလုဒ်**. |
| D88 | Home / test / profile stay without module gate. |

## Action items

| Item | Owner | Ticket |
| --- | --- | --- |
| MM downloadDocx label | draungminoo | **TICK-064** |
