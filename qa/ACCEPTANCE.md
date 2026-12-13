# Stuck Candidates: Acceptance Testing Pack

**Prepared by:** Independent QA, 12 Dec 2026
**For:** the product owner deciding which issues to fix before submission
**Companion to:** `qa/TEST-PLAN.md` (the full test plan, 82 probes)

### How this was done, and what was *not* touched

- **No application file or existing test was modified.** Everything here is new, under `qa/`.
- `src/` and `tests/` may be in use by the development agent, so the **live files were not tested**.
- The expected results in §1 come from `qa/acceptance/oracle.js`. I wrote it independently from `rules.md` and `decisions.md`, and it **does not use `src/core.js`**.
- To check that my acceptance runner is correct, I ran it once against a **frozen copy** of `core.js` in my scratchpad. That copy has sha256 `6239a251aeb7`, last modified 12 Dec 15:34, and it was still identical to the live file at 16:35. The output is saved as `qa/acceptance/baseline-before-fixes-core-6239a251aeb7.txt`. It is a **"before fixes" baseline, not acceptance**. Acceptance means rerunning it on the final build (see §6).
- Browser/UI checks are **NOT RUN**. They are listed in §6 for a person to do.

| Status word | Meaning |
|---|---|
| **PASS / FAIL (baseline)** | Executed on 12 Dec 2026 against build `6239a251aeb7` |
| **NOT RUN** | Designed, not executed. Says nothing about the outcome |

---

## 1. Expected results for `data/sample.csv` (independent calculation)

Full candidate-by-candidate tables: `qa/acceptance/expected-sample-2026-12-01.md` (plus `…-12-12.md` and `…-rules-md-literal.md`).

### 1.1 Totals at report date **1 Dec 2026** (the date the README tells reviewers to use)

| Measure | Expected | Why |
|---|---|---|
| Data rows | **47** | 47 lines after the header |
| Applications | **44** | 47 − 1 exact duplicate (Hana Lee, lines 5 & 47) − 2 conflict groups folded (Rosa Lopez Plumber 6 & 48; Tara Reyes 24 & 25) |
| Stuck | **23** | Dana Wu 13 · Mike Torres 5 · no manager (Electrician) 5 |
| On track | **10** | |
| Closed (Rejected) | **4** | Quinn Brown, Eli Santos, Fay Lopez, Jade Lee |
| Needs a human check | **7** | 5 missing dates (Lena Lee HVAC, Carla Nguyen, Pia Lee CSR, Quinn Santos, Eli Kim Electrician) + 2 backwards conflicts (Rosa Lopez Plumber, Tara Reyes) |
| Unassigned & needing action | **6** | 5 stuck Electricians + Eli Kim (Electrician, no date) |
| Unassigned but on track | **4** | Pia Lee, Ana Smith, Rosa Smith, Pia Lopez (Electrician). See finding D8 |

**Baseline comparison:** the tool matched all of these, candidate by candidate (A-01, A-02, A-03 **PASS (baseline)**).

### 1.2 Expected stuck lists (1 Dec 2026), most overdue first

| Manager | Candidate (job) | Status | Days | Limit | Overdue |
|---|---|---|---|---|---|
| Dana Wu | Kai Lopez (Office Asst) | Interview Scheduled | 21 | 7 | 14 |
| | Ana Kim (CSR) | Send Assessment | 20 | 7 | 13 |
| | Pia Patel (CSR) | Offer Sent | 20 | 7 | 13 |
| | Nia Brown (Office Asst) | Send Assessment | 19 | 7 | 12 |
| | Omar Patel (Office Asst) | Assessment Completed | 12 | 2 | 10 |
| | Sam Santos (Office Asst) | Interview Scheduled | 17 | 7 | 10 |
| | Dev Garcia (CSR) | Offer Sent | 16 | 7 | 9 |
| | Carla Garcia (Office Asst) | Offer Sent | 13 | 7 | 6 |
| | Tara Lee (Office Asst) | Send Assessment | 12 | 7 | 5 |
| | Ana Patel (CSR) | Interview Scheduled | 10 | 7 | 3 |
| | Ivan Santos (Office Asst) | Assessment Completed | 5 | 2 | 3 |
| | Lena Smith (CSR) | Assessment Completed | 4 | 2 | 2 |
| | Carla Patel (Office Asst) | Assessment Completed | 3 | 2 | 1 |
| Mike Torres | Kai Brown (Plumber) | Interview Requested | 20 | 3 | 17 |
| | Rosa Lopez (HVAC) | Assessment Completed | 19 | 2 | 17 |
| | Lena Lee (Plumber) | Interview Requested | 16 | 3 | 13 |
| | Hana Lee (HVAC) | Send Assessment | 19 | 7 | 12 |
| | Pia Kim (Plumber) | Assessment Completed | 3 | 2 | 1 |
| *(no manager)* | Hana Nguyen (Electrician) | New candidate | 16 | 7 | 9 |
| | Hana Smith (Electrician) | Assessment Completed | 10 | 2 | 8 |
| | Eli Garcia (Electrician) | Assessment Completed | 9 | 2 | 7 |
| | Ben Kim (Electrician) | New candidate | 13 | 7 | 6 |
| | Lena Lee (Electrician) | Interview Scheduled | 11 | 7 | 4 |

Boundary cases in the sample worth checking by eye:
- **Hana Lopez** and **Ivan Santos (Plumber)** are at 6 of 7 days (on track, 1 day left).
- **Pia Lee (Electrician)** is at 1 of 2 days (on track).

### 1.3 Business-rule questions the calculation exposed (decisions for you, not defects)

| # | Question | Effect on the sample |
|---|---|---|
| Q1 | **`rules.md` §3 and `decisions.md` #2 disagree.** rules.md says "latest dated record wins, conflict reported". decisions.md says backwards moves go to manual review. The submission ships both documents. | Literal rules.md: Rosa Lopez (Plumber) and Tara Reyes are **on track** as New candidates (review 5, on track 12). decisions.md: both are **review** (review 7, on track 10). The tool follows decisions.md. Reviewers will see both documents, so make sure decisions.md clearly overrides. |
| Q2 | **Report date.** The README tells reviewers to use 1 Dec; the tool defaults to today. | On 12 Dec: 33 stuck, **0 on track**, unassigned 10. The staleness warning is the only signal. Confirm a reviewer opening it today is not confused. |
| Q3 | **Wording of next actions** differs between `rules.md` §1 and the tool (for example, Assessment Completed: rules say "verify whether contact has occurred", the tool says "call the candidate"). | See D11. |
| Q4 | **Unassigned on-track candidates**: rules §4 says unassigned applications "must remain visible until resolved". The tool only counts them. | 4 Electricians not listed. See D8. |

---

## 2. Robustness scenarios (every item in the brief's "What robust means")

Fixtures are in `qa/acceptance/fixtures/` (regenerate with `node qa/acceptance/make-fixtures.js`). Report date 1 Dec 2026 throughout.

| Brief requirement | ID | Fixture | Expected | Baseline |
|---|---|---|---|---|
| Missing or blank fields: no hiring manager | R-01 | `R01-missing-manager.csv` | All 3 (stuck, whitespace-manager review, **on track**) listed as unassigned | **FAIL**: the on-track one is not listed (D8) |
| Missing or blank fields: no status date | R-02 | `R02-missing-date.csv` | Review, no day count; Rejected without a date → closed | PASS |
| Missing or blank fields: no status | R-09 | `R09-missing-status.csv` | Review | PASS |
| Dates in more than one format | R-03 | `R03-date-formats.csv` | 8 formats, all 19 days | PASS |
| Dates: day-first / dot dates | E-06 | `E06-day-first-file.csv` | Not silently read as 11 May | **FAIL** (D5) |
| Duplicate candidates | R-04 | `R04-duplicates.csv` | 1 application, 2 merged, reported | PASS |
| Same person, two jobs | R-05 | `R05-two-jobs.csv` | 2 applications, each judged, cross-referenced | PASS |
| Columns in a different order / an extra column | R-06 | `R06-reordered-extra-columns.csv` | Same verdicts as the sample; ignored columns listed | PASS |
| Missing required column | R-08 | `R08-missing-required-column.csv` | Message names "Status Date" | PASS |
| Empty file | R-07 | `R07a…d` (empty, header only, whitespace, BOM only) | Clear message, no crash | PASS |
| Very large file (10,000+) | R-10 | `R10-large-12000.csv` | 12,000 rows → 11,400 apps, 600 merged, 7,784 stuck, 1,792 on track, 1,628 closed, 196 review (all from the oracle) in < 3 s | PASS (core only; the **page** with 12k rows is NOT RUN) |
| "Without crashing or silently dropping data" | E-01, E-02/03/32 | stray quote; shared email | No row lost | **FAIL** (D1, D2) |

---

## 3. Additional edge cases

Beyond the brief, these are the cases most likely to cause wrong numbers, lost rows or misleading advice.

| ID | Case | Why it matters | Baseline |
|---|---|---|---|
| E-04 | Manual manager pick on a row without email, then next week's file | Wrong manager receives a candidate | **FAIL** (D3) |
| E-05 | Manager = N/A / TBD / - / Unassigned / none | Email to a non-person; candidate never reaches anyone | **FAIL** (D4) |
| E-07 | Unquoted comma in a name | Columns shift; bogus manager | **FAIL** (D6) |
| E-08 | 1/1/1970, 1900-01-01 | 20,000+ days "overdue" tops the email | **FAIL** (D7) |
| E-10 | `Hiring Manager Name` header | Everyone unassigned | **FAIL** (D9) |
| E-16 | Excel `sep=,` first line | File rejected with a confusing message | **FAIL** (D19) |
| E-19 | Windows-1252 export (`José Núñez`) | Names mangled silently ("Jos� N��ez") | **FAIL** (D17) |
| E-34 | 40 stuck for one manager → "Open in email app" | 6,638-character mailto link; Outlook/Windows commonly truncate or refuse past ~2,000 | **FAIL** (D18) |
| E-12 | `Mike Torres.` / `M. Torres` | Manager split into 3 emails | **FAIL** (D12) |
| E-13 | Same row twice, one with a blank manager | Unnecessary manual review | **FAIL** (D13) |
| E-15 | Year `0026` | Silently becomes 2026 | **FAIL** (D16) |
| E-17 | Footer row "Total: 2 applicants" | Should be visible, not judged | PASS (goes to review as "No status") |
| E-20 | Same person, two jobs, two managers, both stuck | Each manager should know about the other application | PASS |
| E-21 | Status `  interview   REQUESTED ` / `Interview-Requested` / `Offer sent.` | Spacing/case matched; others visible in review | PASS |
| E-22 | Headers `  candidate NAME `, `E-mail`, `hiring_manager`, `Status  Date` | Recognised | PASS |
| E-23 | Hired / Withdrawn / On Hold | Visible in review, never stuck (but they will reappear weekly; see TEST-PLAN §3.6) | PASS |
| E-24 | Multi-line quoted note in an extra column | Rows not split | PASS |
| E-25 | Excel trailing commas | No spurious warnings | PASS |
| E-26 | CR-only (old Mac) line endings | Rows read | PASS |
| E-27 | Report date before every status date | Nothing stuck; all review | PASS |
| E-29 | Score "N/A" | Warning only | PASS |
| E-31 | Two statuses on the same day | Review (decisions #3) | PASS |
| E-33 | Offer Sent, then Rejected later | Closed | PASS |

Designed but **NOT RUN** (UI or environment needed):
- Report date set in a different time zone.
- Two browser tabs saving settings at once.
- Fix wizard with 3,000 review rows.
- 50 MB file.
- Pasting into Gmail and Outlook.
- Keyboard-only use.

---

## 4. Findings with reproduction steps

**Standard setup for UI reproduction:** open `index.html` by double-click → drag in the fixture → set the report date in the blue bar to **1 Dec 2026** → close the upload log.
**Automated reproduction:** `node qa/acceptance/run-acceptance.js ./src/core.js` and look at the check ID.
Code locations refer to build `6239a251aeb7` and will shift as the code changes.

### Critical: wrong or missing candidates, with no visible warning

**D1 · A stray quote mark silently deletes the rest of the file** (E-01)
1. Load `E01-stray-quote.csv` (22 candidates; row 2 is `Pipe 5" Guy`).
2. **Expected:** 22 rows read, or an error naming line 3.
3. **Actual:** 2 rows read. The upload log and page say *"Every row is accounted for: 2 rows → 2 applications"*. The only note is "the last row may be cut short".
4. **Customer impact:** 20 candidates never reach a hiring manager, and the safety line tells the office manager nothing is missing.
5. **Cause:** `parseCsv` (core.js ~135) opens a quoted section at a `"` anywhere in a field, not only at the start of the field. An unbalanced quote then absorbs every following line. The reconcile line (app.js ~258, ~515) counts parsed rows, not physical lines, so it can't notice.

**D2 · Different people who share an email address are merged into one** (E-02, E-03, E-32)
1. Load `E02-shared-email.csv` (Ana Kim and Ben Kim, both `family@x.com`, Plumber, same status and date).
2. **Expected:** 2 candidates, or both flagged for a human check.
3. **Actual:** 1 candidate (Ana Kim). Ben Kim appears nowhere except as a line number in a note.
4. Variants:
   - `E03-placeholder-email.csv` (both `n/a`): only Ben Ross survives.
   - `E32-…forward.csv`: Ana Kim is swallowed and Ben Ross's status is used, with the note "earlier status rows replaced".
5. **Customer impact:** real applicants silently dropped. This breaks rules §3 ("must not be automatically merged") and §6.
6. **Cause:** grouping key email + job (core.js ~488). `resolveGroup` (~665–696) never compares names, and there is no list of placeholder emails.

### High: candidate sent to the wrong person, or a misleading day count

**D3 · A manual manager pick for a row without an email leaks into later weeks** (E-04)
1. Load `E04a-line-key-week1.csv` (Jo King, no email, no manager) → assign to Mike Torres.
2. Load `E04b-line-key-week2.csv` (Someone New, Electrician, no email, no manager).
3. **Expected:** Someone New is unassigned.
4. **Actual:** assigned to Mike Torres, marked "chosen by you earlier".
5. **Cause:** these rows are keyed as `line:<row number>` (core.js ~734), and the key is saved permanently to localStorage (app.js ~607, ~1179).

**D4 · Placeholder manager values are treated as people** (E-05)
1. Load `E05-placeholder-manager.csv`.
2. **Expected:** 5 candidates in "no hiring manager".
3. **Actual:** five email cards: "Hi N/A,", "Hi TBD,", "Hi -,", "Hi Unassigned,", "Hi none,". The unassigned section is empty.
4. **Cause:** `assignManager` (core.js ~840) accepts any non-blank text.

**D5 · Day-first and dotted dates are silently misread** (E-06)
1. Load `E06-day-first-file.csv`.
2. **Expected:** `05/11/2026` and `05.11.2026` flagged as ambiguous, because `25/11/2026` in the same file proves the export is day-first.
3. **Actual:** `25/11/2026` is flagged, but the other two are read as **11 May** and reported **204 days overdue** at the top of Mike Torres's email.
4. **Cause:** `parseDate` (core.js ~268) decides each cell alone, and treats `.` like `/` (month-first). European dot dates are almost always day-first.

**D6 · An unquoted comma shifts the columns and invents a manager** (E-07)
1. Load `E07-unquoted-comma.csv` (`Smith, Joe,…`).
2. **Expected:** the row flagged as "more values than columns"; no manager card.
3. **Actual:**
   - The candidate is named "Smith", the manager is **"Plumber"** and the status is "Mike Torres".
   - A "Plumber" email card is created.
   - No column-shift note appears.
4. **Cause:** the overflow note is shown only when the extra cell is non-blank (core.js ~455). Here the shifted-out cell was the blank score.

### Medium: misleading content, or a gap the customer will notice

| ID | Finding | Reproduce | Expected | Actual |
|---|---|---|---|---|
| D7 | Placeholder dates counted literally | `E08-epoch-date.csv` | Flagged as implausible | 20,788 and 46,355 days overdue |
| D8 | Unassigned candidates who are on track aren't listed | `E09-unassigned-on-track.csv`, or the sample (4 Electricians) | Listed in "no hiring manager" (rules §4) | Only counted; first seen when overdue |
| D9 | `Hiring Manager Name` header not recognised | `E10-manager-name-header.csv` | Manager read | Everyone unassigned; a note lists the column as ignored |
| D10 | Email's review line misstates the reason | Sample → Mike Torres email | Says records conflict / need checking | "Also checking 4 records **with missing details**". Rosa Lopez and Tara Reyes have *conflicting*, not missing, details |
| D11 | Next-step wording claims more than the data shows | Any Send Assessment / Interview Scheduled candidate | rules §1 wording ("verify the invitation was sent", "verify the scheduled interview date or outcome") | "Assessment **sent** but not completed"; "Confirm the interview **happened**". The export has no interview date, so it may still be in the future |
| D17 | Windows-1252 exports mangle names silently | `E19-windows-1252.csv` | Readable name, or an encoding warning | "Jos� N��ez", no warning (app.js reads as UTF-8; the binary check needs > 5% bad characters) |
| D18 | "Open in email app" breaks for long lists | `E34-mailto-length-40-stuck.csv` → Mike Torres → Open in email app | Opens a complete email, or warns | Link is 6,638 characters. **UI behaviour NOT RUN**: likely truncated or refused by Outlook/Windows (~2,000 limit) |

### Low: polish

| ID | Finding | Reproduce | Actual |
|---|---|---|---|
| D12 | Manager spelling variants split | `E12-manager-punctuation.csv` | 3 emails: Mike Torres / Mike Torres. / M. Torres, with no warning |
| D13 | Duplicate with a blank manager sent to manual review | `E13-blank-manager-duplicate.csv` | Review: "dates do not show which is current" (same date, same status) |
| D14 | Subject "Follow-up needed: 0 candidates" | Any manager with nobody stuck | As stated |
| D15 | Greeting "Hi Torres,," | `E14-last-first-manager.csv` | As stated |
| D16 | Year 0026 accepted | `E15-year-0026.csv` | Read as 2026 |
| D19 | Excel `sep=,` line rejected confusingly | `E16-excel-sep-line.csv` | "missing these columns… Columns found: sep=." |

---

## 5. Priority summary (customer impact)

| Priority | Findings | Recommendation |
|---|---|---|
| **Critical** | D1 stray quote loses rows · D2 different people merged | Fix before submission. Both break the brief's headline rule "without silently dropping data", and both are easy for a reviewer to try |
| **High** | D3 manager leaks across weeks · D4 placeholder managers · D5 day-first dates · D6 column shift invents a manager | Fix before submission if possible. If not, document them as known limitations in the README |
| **Medium** | D7, D8, D9, D10, D11, D17, D18 | D8, D10 and D11 are cheap and touch "misleading recommendations"; worth doing. Document the others |
| **Low** | D12–D16, D19 | Optional |
| **Decisions** | Q1–Q4 (§1.3) | Q1 (rules.md vs decisions.md) should be settled, because reviewers read both |

---

## 6. Final acceptance checklist

Run this **after the development agent has finished**. Record the result, date and build hash next to each item. Leave an item unticked until it has actually been executed.

### 6.1 Automated (about 1 minute)

| ✓ | Check | How | Pass when |
|---|---|---|---|
| ☐ | Record the build | `sha256sum src/core.js src/app.js index.html` | Hashes noted at the top of the results |
| ☐ | Developer suite | `npm test` | All tests pass, 0 fail |
| ☐ | Independent oracle unchanged | `node qa/acceptance/oracle.js data/sample.csv 2026-12-01` | Output identical to `expected-sample-2026-12-01.md` |
| ☐ | Acceptance runner | `node qa/acceptance/run-acceptance.js ./src/core.js` | A-01…A-03 and R-01…R-10 all PASS. Every E-check for a finding you chose to fix now PASSES. Compare with `baseline-before-fixes-core-6239a251aeb7.txt`: **no check that passed before now fails** |
| ☐ | QA probe suite | `node qa/qa-probes.js "$(pwd)/src/core.js" ./data/sample.csv` | No new failures compared with `qa-probe-output-2026-12-12.txt` |
| ☐ | Expected values not edited to pass | The project has no git, so compare `sha256sum qa/acceptance/*.js qa/acceptance/expected-*.md` with the hashes recorded when this pack was handed over | Only an agreed requirement change may alter an expected value, recorded in decisions.md |

### 6.2 Manual in the browser (about 30–40 minutes)

| ✓ | Check | Pass when |
|---|---|---|
| ☐ | **Fresh-machine run:** unzip, follow the README only, open `index.html`, load the sample | Done in < 10 min with no install; no console errors (F12) |
| ☐ | Sample at report date 1 Dec 2026 | Page counts = §1.1; Dana Wu and Mike Torres email tables = §1.2 in the same order; "Every row is accounted for: 47 rows → 44 applications" |
| ☐ | Unassigned section | 5 stuck Electricians + Eli Kim visible (plus the 4 on-track ones if D8 is fixed) |
| ☐ | Assign Electricians with "Set all to" + remember, then reload the page and the file | Assigned automatically; source shown as a saved rule; the file on disk is unchanged |
| ☐ | Needs a human check | 7 items with plain reasons; resolving Tara Reyes by picking "Offer Sent" moves her to on track (exactly 7 days) |
| ☐ | Fix wizard | Typed date after the report date is refused; Back keeps entries; Undo restores the original |
| ☐ | Thresholds | Change Assessment Completed to 5 → Ivan Santos (5 days, exactly at the limit), Lena Smith (4), Carla Patel (3) and Pia Kim (3) drop out of the stuck lists; Omar Patel, Rosa Lopez (HVAC), Hana Smith and Eli Garcia stay; reset restores 2 |
| ☐ | Report date today (12 Dec) | Staleness warning visible; numbers match `expected-sample-2026-12-12.md` (33 stuck) |
| ☐ | Each robustness fixture R01–R10 dropped into the page | Matches §2; no crash; clear messages for R07/R08 |
| ☐ | 12,000-row file in the page | Results in < 3 s; page scrolls; "all candidates" table opens without freezing |
| ☐ | Each fixed Critical/High finding (D1–D6) reproduced via §4 steps | The expected behaviour is now seen in the page, not just in the runner |
| ☐ | Copy email → paste into Gmail and Outlook | Table layout kept; names and days correct |
| ☐ | Open in email app (sample, Dana Wu) | Opens with the complete list (and check the 40-candidate fixture if D18 was addressed) |
| ☐ | CSV and .txt downloads | Open in Excel; no formula executes (`=HYPERLINK` from `tests/fixtures/messy.csv` shows as text) |
| ☐ | Privacy | DevTools Network tab: no requests after the page loads |
| ☐ | Narrow window / hide menu | Usable at 375 px; choice remembered |
| ☐ | Browsers | Chrome and Edge at minimum (Firefox/Safari if claimed in the README) |

### 6.3 Submission contents (brief "What to submit")

| ✓ | Item | Pass when |
|---|---|---|
| ☐ | README | The office manager can follow it; run instructions work as written; known limitations list every unfixed Critical/High finding |
| ☐ | Definition of done + customer questions | `done.md` / `rules.md` written before building; Q1 conflict with decisions.md explained |
| ☐ | Evidence | Test output and screenshots regenerated on the **final** build (the current `evidence/` predates any fixes) |
| ☐ | Raw agent logs | Included unedited |
| ☐ | Half-page note | What to build next; what is reusable for 200 customers |

---

## Files in this pack

| Path | Purpose |
|---|---|
| `qa/ACCEPTANCE.md` | This document |
| `qa/acceptance/oracle.js` | Independent expected-results calculator (does not use `src/`) |
| `qa/acceptance/expected-sample-*.md` | Oracle output: 1 Dec, 12 Dec, and rules.md-literal |
| `qa/acceptance/make-fixtures.js` | Regenerates `fixtures/` |
| `qa/acceptance/fixtures/` | 43 test files (R = brief robustness, E = edge cases / reproductions) |
| `qa/acceptance/run-acceptance.js` | 45 requirement-based checks; prints the build hash |
| `qa/acceptance/baseline-before-fixes-core-6239a251aeb7.txt` | Runner output on the pre-fix build (24 pass, 21 fail) |

Hand-over hashes (sha256, first 12 characters), 12 Dec 2026:
- `oracle.js` 54610ee33802
- `run-acceptance.js` 60dbc0550922
- `make-fixtures.js` 959a20303a14
- `expected-sample-2026-12-01.md` 77a83eb56664
- `expected-sample-2026-12-12.md` 5dc7359cf14a
- `…-rules-md-literal.md` 0834c45c5880
