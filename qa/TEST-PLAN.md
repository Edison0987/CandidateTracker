# Stuck Candidates: Independent QA Test Plan

**Author:** Independent QA (not the implementing agent)
**Date:** 12 Dec 2026
**Build under test:** working copy of `src/core.js` / `src/app.js` / `index.html` as of 12 Dec 2026 (no version control, so there's no commit hash)
**Sources reviewed:** `brief.md` (customer request + exercise), `rules.md`, `done.md`, `decisions.md`, `README.md`, `data/sample.csv`, `tests/`

> No application source file was modified. Everything in this folder is new.

## Status legend

| Status | Meaning |
|---|---|
| **PASS** | Executed on 12 Dec 2026; actual behaviour matched the expected behaviour |
| **FAIL** | Executed; actual behaviour did not match. See the *Actual* column and the Defects section |
| **NOT RUN** | Designed but not executed yet (mostly browser/UI tests). **Not** evidence of anything |

Expected behaviour comes from the **requirements** (`brief.md`, `rules.md`, `done.md`, `decisions.md`), not from what the code currently does.

---

## 1. Execution summary

| Run | What | Result |
|---|---|---|
| Developer suite | `npm test` (28 tests, Node 24.13.1) | 28/28 pass |
| QA probe suite | `node qa/qa-probes.js ./src/core.js ./data/sample.csv` (82 probes against the core logic, the same code the page runs) | **63 pass, 19 fail** (full output in `qa/qa-probe-output-2026-12-12.txt`) |
| Browser / UI tests | Sections 4.9 – 4.11 | **NOT RUN.** They need a person or browser automation |

Two of my first probe expectations were wrong (DI-01, DU-09) and I corrected them before the final run. Both are noted below so the record is honest.

---

## 2. Defects found (by severity)

| # | Sev | Probe | Defect | Requirement broken |
|---|---|---|---|---|
| D1 | **Critical** | CS-04 | **One stray `"` silently drops the rest of the file.** A 22-row file with `Pipe 5" Guy` on row 2 is read as **2 rows**. The other 20 candidates disappear. The only message is "the last row may be cut short", and the page and upload log both say **"Every row is accounted for: 2 rows → 2 applications"**. | rules §6 "No application may be silently discarded"; brief "without … silently dropping data" |
| D2 | **Critical** | DU-02, DU-03, DU-04 | **Different people who share an email + job are merged into one.** Two siblings on `family@x.com`, or two candidates with email `n/a`, become one application. The second person vanishes from every list. If their statuses differ, the "later" person wins with only a note saying an "earlier status row was replaced". | rules §3 "Records without sufficient identifying information must not be automatically merged"; §6 no silent discard |
| D3 | **High** | HM-06 | **Manual manager picks for rows with no email leak into later weeks.** Their key is `line:<row number>` and it is saved in localStorage. Next week, whoever sits on that row number (with no email or job and no manager) is **silently given the same manager**. | rules §4; "incorrect hiring manager assignments" |
| D4 | **High** | HM-01 | **Placeholder manager values become real managers.** `N/A`, `TBD`, `-`, `Unassigned` and `none` each get their own email draft ("Hi N/A,") instead of going to the unassigned section. | rules §4 "Candidates without an assigned hiring manager are displayed in a separate unassigned section" |
| D5 | **High** | DT-22 | **A day-first (UK-style) file is silently misread.** `25/11/2026` is flagged, but `05/11/2026` in the same file is read as **11 May** and reported as **204 days stuck**. One day-first date proves the file's convention, yet the tool still guesses for every other date. | rules §5 "must not invent an inactivity duration"; misleading follow-ups |
| D6 | **High** | CS-05, CS-05b | **An unquoted comma in a name shifts the columns and creates a bogus manager.** `Smith, Joe,…` yields manager **"Plumber"**, status "Mike Torres", and a "Plumber" email card. The "more values than columns" note is **not** shown when the overflow cell is blank (the usual case). | rules §6 malformed records reported; wrong manager |
| D7 | Medium | DT-21 | Placeholder dates such as `1/1/1970` are accepted. The candidate is reported as **20,788 days stuck** at the top of the manager's email. There is no plausibility window (for example, more than a year before the report date). | rules §5 invalid dates flagged |
| D8 | Medium | HM-07 | **Unassigned candidates who are on track** are only counted, never listed. They first appear when they become overdue. | rules §4 "Unassigned applications must remain visible until resolved" |
| D9 | Medium | CS-11 | A header named `Hiring Manager Name` (or `Assigned To`, `Recruiter Name`) is not recognised, so **every** candidate becomes unassigned. There is a note, but the cause is easy to miss. | brief "column names in a different order / extra column" spirit; usability |
| D10 | Medium | EM-03 | The email says "Also checking N records **with missing details**" even when the reason is conflicting or backwards records (Rosa Lopez, Tara Reyes). The manager is told the wrong thing. | misleading recommendations |
| D11 | Medium | EM-04 | The "Send Assessment" reason says "**Assessment sent** but not completed". The status may mean it *still needs sending*, and rules.md says to *verify that it was sent*. Similarly, "Interview Scheduled > 7 days → *Confirm the interview happened*" may be premature: the export has no interview date, so the interview may still be in the future. | rules §1 actions; §8 known limitations |
| D12 | Low | HM-03 | `Mike Torres.` and `M. Torres` become separate managers with no warning (only exact case or space variants are merged). | wrong manager split |
| D13 | Low | DU-07 | Two rows that are identical except that one has a blank manager go to "Needs a human check" with the message "dates do not show which is current". It is the same row, and the blank could simply be filled. This creates unnecessary manual work. | usability |
| D14 | Low | EM-05 | A manager with nothing stuck gets the subject "Follow-up needed: **0 candidates**". | usability |
| D15 | Low | EM-06 | A manager written as "Torres, Mike" gets the greeting "Hi Torres,,". | usability |
| D16 | Low | DT-23 | `11/12/0026` is silently read as 2026. | rules §5 |

---

## 3. Requirements that may have been overlooked

1. **Identity is checked by key only, never by content.** Nothing checks that grouped rows are the same *person* (name). This causes D2. A name mismatch inside a group should block the merge and flag it.
2. **Parse failures aren't measured against the file.** The "every row accounted for" line counts *parsed* rows, so it can never notice rows lost by the parser (D1). It should compare against the number of physical lines, or flag a quoted field that runs over many lines.
3. **There's no list of placeholder values** (`n/a`, `none`, `tbd`, `-`, `unknown`, `test@test.com`) for email and manager. This causes D2 and D4.
4. **Date format is decided per cell, not per file** (D5). Real exports use one convention per file.
5. **Saved data is keyed on row position** (D3). Anything stored across weeks needs a key that is stable across weeks.
6. **Closed statuses can't be configured.** Only "Rejected" is closed. "Hired" and "Withdrawn" will land in "Needs a human check" every single week (decisions Q5 recognises this, but there's no way to add a status in Settings).
7. **Saved data grows without limit and goes stale.** `settings.assignments` grows every week and is never pruned. A job → manager rule keeps assigning silently after the manager has left, and the *email* doesn't show that the manager came from a saved rule rather than the file.
8. **File encoding.** A Windows-1252 export (`José`) is read as UTF-8. Names are mangled silently unless more than 5% of the first 2,000 characters are bad. Not tested by the developer.
9. **The staleness warning only checks the newest date.** If a weekly export accidentally covers the wrong date range, the "more than 7 days" check is the only guard.
10. **The CSV download covers only stuck candidates.** Review and unassigned items aren't in it, so a manager working from the CSV loses them. The formula guard also misses a leading tab or carriage return.
11. **Accessibility** (keyboard-only use of the fix wizard, screen-reader labels) isn't covered anywhere in done.md or the tests.
12. **Multi-tab or concurrent use.** Two tabs both write localStorage and the last save wins. This is untested.

---

## 4. Test cases

Format: **ID · Input · Expected behaviour · Pass/fail criterion · Status (actual)**. All "PASS/FAIL" entries were executed on 12 Dec 2026 with report date **2026-12-01** unless stated otherwise.

### 4.1 Data integrity: nothing silently lost

| ID | Input | Expected | Pass criterion | Status |
|---|---|---|---|---|
| DI-01 | `data/sample.csv` | All 47 data rows belong to an application | Sum of `lines` across applications = 47 = dataRows | **PASS** (47 rows → 44 apps; 1 exact duplicate, 2 conflict groups). *My first expectation of 46 rows was wrong* |
| DI-02 | sample | Every application has exactly one outcome | stuck + onTrack + closed + review = applications | **PASS** (23+10+4+7 = 44) |
| DI-03 | CS-04 file (stray quote) | All 22 rows kept, or a clear error naming the row | dataRows ≥ 22, or a fatal naming the line | **FAIL**: 2 rows read; "accounted for" claims complete (D1) |
| DI-04 | Two different people, same email + job (DU-02/03/04) | Both visible, or both flagged for review | 2 applications, or outcome = review | **FAIL** (D2) |
| DI-05 | Messy fixture `tests/fixtures/messy.csv` | Every row appears in the "all candidates" table | UI shows 27 data rows → 24 applications (counts from core, 12 Dec) and the reconcile line adds up | NOT RUN (UI) |
| DI-06 | Rows with too few or too many cells | Kept and explained | Note present on the row | PASS for too few (developer test). **FAIL** for too many when the extra cell is blank (CS-05) |
| DI-07 | Upload file A, then file B | Overrides and row choices from A don't carry into B | No "corrected" marks on B | NOT RUN (UI). Code resets them on load (app.js:368-369) |

### 4.2 Stuck rules and thresholds

| ID | Input | Expected | Pass criterion | Status |
|---|---|---|---|---|
| TH-01…06 | One row per active status at threshold *t* and *t*+1 days | *t* = on-track, *t*+1 = stuck (7/7/2/3/7/7) | Both verdicts correct for all 6 statuses | **PASS** ×6 |
| TH-07 | Status date = report date | 0 days, on-track | days = 0 | **PASS** |
| TH-08 | Offer Sent threshold changed to 3; 4 days old | stuck | outcome = stuck | **PASS** |
| TH-09 | Rejected, blank date | closed, not review | outcome = closed | **PASS** |
| TH-10 | Settings: threshold 0, negative, blank, 999, "abc" | 0 allowed; negative, blank and text rejected with a message; > 365 capped or rejected | No NaN in emails; stored value is sane | NOT RUN (UI) |
| TH-11 | Change a threshold, reload the page | Threshold kept (localStorage) | Value persists | NOT RUN (UI) |
| TH-12 | Unknown status (Hired, On Hold) | Review with reason "Unknown status" | outcome = review | **PASS** (CS-09) |

### 4.3 Date parsing

| ID | Input | Expected | Status |
|---|---|---|---|
| DT-01…12 | `2026-11-12`, `11/12/2026`, `1/5/2026`, `12 Nov 2026`, `Nov 12, 2026`, `November 12 2026`, `12-Nov-2026`, `2026-11-12T14:05:00Z`, `11/12/2026 2:05 PM`, `Thursday, November 12, 2026`, `11/12/26`, `2026/11/12` | Each parsed to the stated ISO date | **PASS** ×12 |
| DT-R1…R7 | `25/11/2026` (day-first), `02/30/2026`, `13/13/2026`, `next tuesday`, `46336` (Excel serial), blank, `2026-02-29` | No date, correct problem code, row goes to review | **PASS** ×7 |
| DT-20 | Status date after the report date | Review, no day count | **PASS** |
| DT-21 | `1/1/1970` | Flagged as implausible | **FAIL**: 20,788 days stuck (D7) |
| DT-22 | File containing `25/11/2026` **and** `05/11/2026` | Second date flagged as ambiguous | **FAIL**: read as 11 May, 204 days (D5) |
| DT-23 | `11/12/0026` | Rejected | **FAIL**: read as 2026 (D16) |
| DT-24 | 1 Mar → 1 Apr 2026 (spans the US daylight-saving change) | 31 days | **PASS** |
| DT-25 | Report date changed in the date bar to an older export day | Day counts recalculate; rows dated after it go to review | NOT RUN (UI) |
| DT-26 | Open the page with the PC clock in UTC+13 and in UTC-10 | Report date = local today, not the UTC date | NOT RUN (UI) |
| DT-27 | Fix wizard: type a date after the report date | Row turns red; nothing saved | NOT RUN (UI) |

### 4.4 Duplicates and multiple applications

| ID | Input | Expected | Status |
|---|---|---|---|
| FN-01 | Sample: Hana Lee ×2 identical | 1 application, "duplicate merged" note | **PASS** |
| DU-01 | Same row differing only in case/spaces of name and email | Merged, counted as a duplicate | **PASS** |
| FN-02 | Rosa Lopez Plumber: Interview Scheduled 17 Nov → New candidate 28 Nov | Review (went backwards), not reset | **PASS** |
| FN-03/04 | Rosa Lopez (2 jobs), Lena Lee (3 jobs) | Judged separately per job; "also applied for" | **PASS** |
| DU-05 | Send Assessment 10 Nov → Assessment Completed 18 Nov | Latest used, 13 days, noted | **PASS** |
| DU-06 | Rejected → New candidate later | Review | **PASS** |
| DU-07 | Identical rows except one has a blank manager | Merged, blank filled | **FAIL**: sent to review (D13) |
| DU-08 | Two rows with no email, same name + job | Not merged; both warned | **PASS** |
| DU-09 | Pick "Offer Sent" row for Tara Reyes | That row used; review cleared | **PASS** (on-track at exactly 7 days. *My first expectation of "stuck" was wrong*) |
| DU-02/03/04 | Shared or placeholder email, different names | Not merged | **FAIL** (D2) |
| DU-10 | Same email, **different** job titles that differ only in spelling ("HVAC Tech" vs "HVAC Technician") | Treated as 2 jobs, ideally with a hint | NOT RUN |

### 4.5 Hiring manager assignment

| ID | Input | Expected | Status |
|---|---|---|---|
| FN-05 | Sample: Electrician rows (no manager) | All in the unassigned section | **PASS** (6) |
| HM-01 | Manager = `N/A`, `TBD`, `-`, `Unassigned`, `none` | Treated as blank → unassigned | **FAIL** (D4) |
| HM-02 | `Mike Torres` / `mike torres` | One manager, noted | **PASS** |
| HM-03 | `Mike Torres` / `Mike Torres.` | Merged or warned | **FAIL** (D12) |
| HM-04 | Manual assignment for a row that already has a manager | File value wins | **PASS** |
| HM-05 | Job default for Electrician and (wrongly) Plumber | Fills blanks only | **PASS** |
| HM-06 | Manual pick on a no-email row in week 1; different person on the same line in week 2 | Not auto-assigned | **FAIL** (D3) |
| HM-07 | On-track candidate with no manager | Listed in the unassigned section | **FAIL**: only counted (D8) |
| HM-08 | UI: "Set all to" + "remember", then upload next week's file | Electricians auto-assigned; source shown as "saved rule" | NOT RUN (UI) |
| HM-09 | UI: Settings → "forget" a job rule | Next render: candidates unassigned again | NOT RUN (UI) |
| HM-10 | UI: Add a new manager whose name differs only in case from an existing one | No duplicate manager created | NOT RUN (UI) |
| HM-11 | Export the source file after assigning | File unchanged on disk | NOT RUN (code never writes the file; confirm by hash) |

### 4.6 CSV structure and robustness

| ID | Input | Expected | Status |
|---|---|---|---|
| CS-01 | Sample with columns reversed and an extra "Source" column | Identical verdicts; "ignored" note | **PASS** |
| CS-02 | Missing Status Date column | Fatal naming it | **PASS** |
| CS-03 | Empty / whitespace-only / header-only | Clear message, no throw | **PASS** |
| CS-04 | Stray unbalanced quote | All rows kept or a precise error | **FAIL** (D1) |
| CS-05/05b | Unquoted comma in a name | Row flagged as shifted; no bogus manager | **FAIL** (D6) |
| CS-06 | Title line above the header | Clear message | **PASS** (message is accurate but could suggest "remove the title line") |
| CS-07 | Semicolon- and tab-separated | Read | **PASS** |
| CS-08 | .xlsx renamed .csv | "Save as CSV" message | **PASS** |
| CS-10 | No Email column | Carries on, says so | **PASS** |
| CS-11 | `Hiring Manager Name` header | Recognised | **FAIL** (D9) |
| CS-12 | Windows-1252 file with `José Núñez` | Readable name, or an encoding warning | NOT RUN |
| CS-13 | Duplicate headings (two "Email" columns) | First used; note | Covered by developer test only; NOT RUN by QA |
| CS-14 | Formula-like name `=HYPERLINK(...)` → CSV download | Neutralised in the download | NOT RUN (UI). Guard exists for `= + - @`, but not for a leading tab or CR |
| CS-15 | Multi-line quoted field (address with a line break) | One row, correct line numbers | Developer test passes; NOT RUN by QA |

### 4.7 Reports and follow-up recommendations

| ID | Input | Expected | Status |
|---|---|---|---|
| EM-01 | Sample, Dana Wu | Most overdue first; days and next step on each line | **PASS** (13 candidates, order 14→1) |
| EM-02 | Candidate name `<img src=x onerror=…>` | Escaped in the HTML email | **PASS** |
| EM-03 | Mike Torres email (has backwards-status candidates) | Review line states the real reason | **FAIL** (D10) |
| EM-04 | Wording of "Send Assessment" | Doesn't assert it was sent | **FAIL** (D11) |
| EM-05 | Manager with 0 stuck | Subject not "0 candidates" | **FAIL** (D14) |
| EM-06 | Manager "Torres, Mike" | Sensible greeting | **FAIL** (D15) |
| EM-07 | Every stuck item's reason and action matches rules.md §1 for its status | 1:1 match | NOT RUN as an automated check; manual review found D11 |
| EM-08 | Candidate with a score-vs-status mismatch (Nia Brown) | Note in the email; verdict unchanged | PASS (developer test + FN-07 output) |
| EM-09 | Unassigned stuck candidates | **Not** in any email until assigned; clearly shown on the page | Core: PASS (FN-05). UI: NOT RUN |
| EM-10 | Copy email → paste into Gmail and Outlook desktop | Table layout kept | NOT RUN |
| EM-11 | "Open in email app" with 40 candidates | mailto doesn't truncate silently (Outlook caps around 2,000 characters) | NOT RUN, **likely risk** |
| EM-12 | No email is sent automatically | Only user-initiated copy/mailto | NOT RUN (code inspection: no network calls found) |

### 4.8 Performance

| ID | Input | Expected | Status |
|---|---|---|---|
| PF-01 | 12,000 unique rows (0.8 MB) | < 2 s in core; none lost | **PASS** (157 ms) |
| PF-02 | 100,000 rows (6.6 MB) | < 10 s; none lost | **PASS** (1,149 ms) |
| PF-03 | 12,000 rows, all duplicate pairs | Fast; 6,000 merged | **PASS** (119 ms) |
| PF-04 | `data/large-12000.csv` dropped into the page | Page usable within 3 s; scroll smooth; "all candidates" table doesn't freeze the tab | NOT RUN (UI) |
| PF-05 | 12,000 rows where 3,000 need review → open the fix wizard | Wizard renders within a few seconds | NOT RUN, **likely risk** (one input per row) |
| PF-06 | 50 MB file | Clear message or completes; no tab crash | NOT RUN |

### 4.9 Usability (manual, browser)

| ID | Scenario | Pass criterion | Status |
|---|---|---|---|
| UX-01 | A non-technical person follows the README from a fresh download to the first email | Done in under 10 minutes, unaided | NOT RUN |
| UX-02 | Double-click `index.html` from disk in Chrome, Edge, Firefox and Safari | Loads with no console errors; drag-drop works | NOT RUN |
| UX-03 | The upload log appears, can be skipped, and can be reopened | As described in the README | NOT RUN |
| UX-04 | Fix wizard: Back keeps entries; Finish later; Undo a correction | Each works; marked "you filled this in" | NOT RUN |
| UX-05 | Staleness warning when the newest date is more than 7 days before the report date | Visible at the top | NOT RUN |
| UX-06 | Narrow window (375 px) and the hide-menu toggle | Usable; choice remembered | NOT RUN |
| UX-07 | Keyboard only: upload, wizard, copy email | All reachable; visible focus | NOT RUN |
| UX-08 | Clear browsing data | Settings lost as documented; no errors | NOT RUN |
| UX-09 | Privacy: DevTools Network tab during the whole flow | Zero network requests after the page loads | NOT RUN |

---

## 5. Test data used and needed

- **Used:** `data/sample.csv`, inline CSVs in `qa/qa-probes.js`, and generated 12k/100k files (in memory).
- **Still needed for NOT RUN cases:** a Windows-1252 export; a fully day-first export; a 50 MB file; a file with 3,000 review items; an export with real Discovered headers (ask the customer for one real header row, which would settle CS-11-type risks).

## 6. How to rerun

```
node --test tests/core.test.js                         # developer suite
node qa/qa-probes.js "$(pwd)/src/core.js" ./data/sample.csv   # QA probes (Git Bash)
```

A probe that currently FAILs should flip to PASS once its defect is fixed. Don't edit a probe's expected value to make it pass unless the requirement itself changes, and record that change in `decisions.md`.
