# Pulse QA2 | Changelog 66 | 16 December 2026

**Pass for all three requested fixes. One Low follow-up on Back.**

Local fingerprints matched before and after. Core d3a4e7c4d662, app ff3df205bfdd, export 070213dacd3b, index eb24b9421bdc.

- [119 automated tests](tests.txt) and [28 targeted Chrome checks](section64-retry.txt) passed with no browser suite page errors.
- [Four overlaps](overlap.txt) appeared in the relevant groups, including the office-only unknown status first. Four candidates counted once each. With a report date of 1 Dec, changing Max's future date to 24 Nov and leaving his email blank produced a [saved draft](max.eml) asking only for the email address. [Decoded draft](max.txt).
- [Search validation](errors.txt) revealed Lena Lee's invalid date and cleared the Quinn search. The suite also verified focus, folded rows, other answers and Hiring managers.
- [Layout measurements](layout.txt) show no table overflow at 360, 420 or 1280 px on the 100-record fixture. [360 px](scroll360.png) and [420 px](scroll420.png) show the sticky group title and stacked fields.

## Low | Back hides saved fields after an unknown status is resolved

Use [back.js](back.js) with ui.cjs, or upload these rows with the standard header and report date 1 Dec 2026 in a clean profile.

    Zoe,not-an-email,Tech,Dana Wu,On Hold,2027-01-03,140
    Ada,a@example.com,Tech,Dana Wu,Offer Sent,2026-11-01,

No delegation choices appear. For Zoe select Assessment Completed, 25 Nov 2026, zoe@example.com and 89. Save, then click Back from Hiring managers. Only the status can be edited. Back is now disabled. The summary still shows all four corrections. No data loss observed.

[Before](before.png) · [Back](back.png) · [Summary evidence](back.txt)

Review officeFills and attShown in src/app.js. An office-only review initially exposes all fields, then once status is resolved the filters depend on delegation choices the user was never offered. Retain the fields actually answered in this session for Back. Add a regression that changes the score on Back and verifies it in the summary.

Scope was local Chrome with synthetic and project fixtures. No real sending, hosted site, cache update or full rerun of the 81 earlier browser checks. QA artifacts only.
