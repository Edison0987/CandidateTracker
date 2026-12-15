# QA round 5: what changed and what to check

> **Done. Kept as a record.** Two QA agents ran this list on 15 Dec, on the build below (§56): [QA's report](../qa/round5/ROUND5-REPORT.md), [second QA's report](../qa/round5/second/ROUND5-REPORT.md). The fixes are CHANGELOG §57–60, and the second QA approved the §60 build at 22:07 ([review](../qa/round5/second/section60/REVIEW.md)). The fingerprints and test count below are for the old build; the current ones are in [SUBMISSION-CHECKLIST.md](SUBMISSION-CHECKLIST.md).

**For:** the independent QA agent
**Prepared:** 15 Dec 2026, evening (UTC+8), by the documentation agent, who wrote none of the code. This replaces the round 5 list given in chat on 15 Dec at 11:49, and takes in QA's own review of that list (15 Dec, 11:57 and 12:29).
**Covers:** CHANGELOG §36–56. QA has tested none of it independently.

## 1. Ground rules

- **Test this build only.** If a fingerprint below differs, stop and ask the product owner.
- **Read only.** Don't change code, tests or docs. Write only to `qa/round5/`. Recommend fixes; the development agent makes them.
- The product owner's decisions are requirements, not defects: [decisions.md](../decisions.md) 53–69. If one leads to a bad result, report it as **PRODUCT DECISION**.
- Labels: **PASS, FAIL, NOT RUN, BLOCKED, PRODUCT DECISION, KNOWN LIMITATION, OUTDATED TEST**. Anything not run is NOT RUN, never a pass.
- Made-up data only. Nothing is sent to a real address.

| File | sha256 (first 12 characters) |
|---|---|
| `src/core.js` | `c238b23818b8` |
| `src/app.js` | `3bf9488d531c` |
| `src/export.js` | `f813bab44af0` |
| `index.html` | `e1aea3c822f8` |

This build is the working copy. It is not committed, so GitHub and the live page still show §42.

**Before you start:**
- `npm test`: 102 of 102 passed for the documentation agent on 15 Dec, evening. It covers the rules, email, picture and PDF, **not the window or the tour**.
- The page calls `analyze` with `guess: true` **and** `askManager: true`. Scripts that leave these out test different behaviour from what the office sees.
- The tour opens on every page load. `localStorage['stuckCandidates.tourOff'] = '1'` keeps it away; the older `tourDone` no longer works.
- The window has 3 steps, not 10, so the round 2–4 browser scripts need rewriting.

## 2. What changed

| Section | Change | Decision |
|---|---|---|
| §36–40 | Answers kept when rows join; Missing emails first (later folded into Please check); online; Send rows grouped by reason; two "Send with…" choices that need no account | 51–53 |
| §41 | 3 steps instead of 10. The tool guesses: furthest step for clashing rows, status typos, missing score | 54 |
| §42, 45–49, 53 | Guided tour: on every page load, covers the log, each section, the save button and the red warning | 55, 58–62, 66 |
| §43 | The page shows only the upload area and the report date | 56 |
| §44 | Report date in every screen of the window | 57 |
| §50 | Closing note and Start again | 63 |
| **§51** | **No usable status date = stuck** | 64 |
| §52 | Red bar when stuck candidates have no manager; "Send again" when candidates are added after sending | 65 |
| §54 | PDFs saved in one chosen folder | 67 |
| **§55–56** | **Missing details are left to the hiring manager by default, and the candidate counts as stuck** | 68, 69 |

## 3. What to check, most important first

### A. Does every candidate reach the right manager, or a clear warning?

1. **Counts.** With the report date at 1 Dec 2026 and nothing filled in, expect:

   | File | Stuck | To check | On track | Finished |
   |---|---|---|---|---|
   | `data/sample.csv` | 29 | 0 | 11 | 4 |
   | `tests/fixtures/messy.csv` | 18 | 2 | 3 | 1 |
   | `data/owner-tests/messy-100-records.csv` (and the re-download) | 65 | 0 | 17 | 9 |
   | `data/owner-tests/30-records-no-hiring-managers.csv` | 18 | 0 | 9 | 3 |

   Work out the sample by hand too: these numbers come from the tool itself.
2. **Every row adds up,** per manager and in total, on every file, before and after answers, deletions and a new report date. Repeat it with random files.
3. **No usable date (§51).** Test blank, unreadable (2026-02-29), two-way and future dates. Each one is stuck, listed last, with "No date on file" or "Check date: …", and never a number of days, "null" or "NaN". Finished candidates are never stuck. Check the preview, picture, PDF and email file all agree.
4. **Left to the manager (§55).** For each of the six kinds, the email asks for the right detail. Try two missing details on one person, and a missing detail on a candidate with no manager (nobody should appear to have been asked).
5. **Filling in.** Type a date that makes someone on track; they should leave the email. Leave one box blank; that person is left to the manager. Go Back and switch the choice both ways; nothing typed should be lost without a warning.
6. **Only the office can fix** an unknown status or a damaged row. These must never be passed to a manager, and never be lost. Check that the summary still shows them if the user skips ahead.
7. **Clashing rows.** Rejected, Hired or Withdrawn, then a newer active row; two finished statuses; the same day; two different managers; a furthest row with no date. Does the summary make it clear, and does Change fix it?
8. **Typos.** "Rejectd" closes a candidate. Does Undo on one affect others with the same spelling, and does the screen say so?
9. **Rows that join (§36).** Type an email that joins two rows with answers on both. The answers and the right date must survive.

### B. Does the Send step tell the truth?

10. **Sent marks.** Pop-up blocked, copy refused, folder not writable, Cancel on the folder question. Is the email still marked Sent?
11. **Send again (§52).** Add a candidate after sending; then remove one; then change the report date.
12. **Red bar.** The number is right on the summary, on each Send screen and on the last screen, including after "Skip everything left".
13. **PDF folder (§54).** Choose, cancel, Use Downloads, the same file twice, the folder deleted, the file open in another program, and the page reopened from disk and from a web address. Choosing the folder needs a person: an automatic test can't click the browser's window.
14. **Send with…** Try all six choices. The last two need no account.

### C. The window and the tour

15. **Report date (§44).** Change it on every screen, also with something typed but not saved. A typed date that falls after the new report date must not be accepted silently.
16. **Closing and starting again (§50).** "Completed" shows only when every email is marked as sent. After Start again, no answers, marks or candidates carry over, but managers and settings stay. Try two different files in a row.
17. **Finish later and Continue** keep the answers.
18. **Tour.** Back, Next, Skip, Esc, Finish; on every load; off in Settings; 1280 and 420 pixels wide. It must never block a button the user needs.
19. **Speed.** A large file with many problems (the 12,000-row file has few). Note any wait over 2 seconds.
20. **Earlier open findings** ([KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) §3): check which still happen, above all R4-5, R4-6, R3-4 and R3-5.

### D. [done.md](../done.md)

Report each of the 10 criteria separately. Criteria 1, 7 and 8 need a real first-time user, so they stay NOT RUN until someone does the trial.

## 4. Already seen by the documentation agent (please confirm)

| What | Where |
|---|---|
| **Bea Lake is in Dana Wu's email twice** if her missing email is left to the manager, which is the preselected choice. §37 was made to prevent this. | 100-row file, lines 81 and 82 |
| Her Offer Sent row (5 days, limit 7) is listed as stuck only because the email is missing. | Same file |
| Rejected in October, then applied again in November: in no email. The summary mentions it. | `core.js`, made-up rows |
| Clashing rows with two managers: the furthest row's manager gets the candidate, not the newest row's. | `core.js`, made-up rows |
| "What you changed" says "Left to the hiring manager" for a candidate who has no manager. | Eli Kim, `sample.csv` |

The first four are also questions for the product owner ([DECISION-LOG.md](DECISION-LOG.md), section H).

## 5. Report

Write `qa/round5/ROUND5-REPORT.md`: the build tested, the results by label, and for each finding the file, the steps, what you saw, what you expected, the severity and a recommended fix. End with the questions for the product owner.
