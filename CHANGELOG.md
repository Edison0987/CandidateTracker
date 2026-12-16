# Changelog

All changes to **Pulse** (called Stuck Candidates until section 62), in the order they were made. These are rebuilt from the raw agent session log submitted with this work (the folder had no version control, so the session log is the record). Times are local (UTC+8).

Each entry says what I asked for, what changed, and how it was checked. Where a change altered a rule, the matching row in [decisions.md](decisions.md) is linked. Screenshots are in [evidence/](evidence/); the current ones are in [evidence/pulse/](evidence/pulse/).

**Older entries use older step numbers.** The window had up to 10 steps until 14 Dec; names such as "step 8" or "Needs your attention" in entries before section 41 refer to that version. Pulse has **3 steps plus a summary** (Please check, Hiring managers, Send emails) and an interactive guide (sections 41 to 49).

| Stage | When | Tests passing |
|---|---|---|
| 0. Definitions written before building | 11 Dec, 23:51 | n/a |
| 1. Scoping with the agent | 12 Dec, 00:01–00:09 | n/a |
| 2. First working version | 12 Dec, 00:09–00:18 | 22 |
| 3. Navigation and settings | 12 Dec, 00:22–00:36 | 22 |
| 4. Upload log | 12 Dec, 13:14 | 23 |
| 5. Fix missing details window | 12 Dec, 13:35–14:06 | 25 |
| 6. Shorter emails | 12 Dec, 14:19 | 26 |
| 7. Rows that disagree | 12 Dec, 14:29–15:25 | 27 |
| 8. On-track list in emails | 12 Dec, 15:33 | 28 |
| 9. Fixes from the independent QA review | 12 Dec, 16:40–17:36 | 48 |
| 10. Multiple applications or rows | 12 Dec, after 17:36 | 50 |
| 11. Review or delete rows in the fix window | 12 Dec, 19:00–19:15 | 52 |
| 12. Suggested deletions | 12 Dec, after 19:15 | 52 |
| 13. Manager email check | 12 Dec, evening | 52 |
| 14. Easier-to-read Multiple rows screen | 12 Dec, evening | 52 |
| 15. Plain step names | 12 Dec, evening | 52 |
| 16. Faster, plainer upload log | 12 Dec, evening | 52 |
| 17. Status date in the emails | 12 Dec, evening | 53 |
| 18. Clearer summary of changes | 12 Dec, evening | 53 |
| 19. Score not found / retake needed | 12 Dec, evening | 54 |
| 20. "Open in email app" did nothing | 12 Dec, evening | 54 |
| 21. Table as a picture, plus a PDF | 12 Dec, night | 58 |
| 22. "Send with…" Gmail / Outlook / Apple Mail | 12 Dec, night | 58 |
| 23. Sending the emails inside the fix window | 13 Dec | 58 |
| 24. Result boxes on the summary | 13 Dec | 64 |
| 25. Fixes from QA round 3 (written by the QA agent) | 13 Dec, 01:24–01:27 (before §24; recorded after it) | 64 |
| 26. Review of the QA agent's fixes | 13 Dec, late morning | 64 |
| 27. Needs your attention step, date rule, renames, finished managers, Gmail guide | 13 Dec, late morning | 72 |
| 28. Fix unknown statuses and damaged rows in the tool | 13 Dec, midday | 76 |
| 29. Paste keys for Windows and Mac | 13 Dec, midday | 76 |
| 30. Going back to "Needs your attention" keeps your answers | 13 Dec, afternoon | 76 |
| 31. Summary: hiring manager column and per-manager count | 13 Dec, afternoon | 77 |
| 32. Dates that can only be one date are read, not held | 13 Dec, afternoon | 77 |
| 33. Send screen: "From the file to this email" for each manager | 13 Dec, afternoon | 78 |
| 34. Review of the product owner's messy file: details, dates, capitals | 13 Dec, evening | 81 |
| 35. QA fixes: typed details keep earlier answers; Back; fill-all dates | 13 Dec, evening | 82 |
| 36. QA round 4: answers when rows join, and the remaining round 4 checks | 13 Dec, evening | 84 |
| 37. New first step: Missing emails & names | 13 Dec, evening | 84 |
| 38. Online: public GitHub repository and GitHub Pages | 14 Dec, early morning | 84 |
| 39. Send screen: rows grouped by reason | 14 Dec | 84 |
| 40. Send with: a choice that needs no email account | 14 Dec | 84 |
| 41. Fewer steps: 10 down to 3, and the tool makes some guesses | 14 Dec | 89 |
| 42. Guided tour | 15 Dec | 89 |
| 43. Less on the screen; the tour moves into the window | 15 Dec | 89 |
| 44. Report date inside the window | 15 Dec | 89 |
| 45. The guide shows every time the page opens | 15 Dec | 89 |
| 46. Guide step on the upload log (Review Data) | 15 Dec | 89 |
| 47. The guide points to the save button | 15 Dec | 89 |
| 48. The save pointer looks like the rest of the guide | 15 Dec | 89 |
| 49. The guide explains each section as you scroll | 15 Dec | 89 |
| 50. Closing note and Start again | 15 Dec | 89 |
| 51. No status date means stuck | 15 Dec | 96 |
| 52. Warning before sending: no hiring manager | 15 Dec | 96 |
| 53. The guide points out missing hiring managers | 15 Dec | 96 |
| 54. One folder for the PDFs | 15 Dec | 96 |
| 55. Who fills in what is missing | 15 Dec | 102 |
| 56. Wording: "Leave it to the hiring manager" | 15 Dec | 102 |
| 57. Fixes from QA round 5 | 15 Dec | 108 |
| 58. Fixes from the QA recheck | 15 Dec | 112 |
| 59. Fixes from the review of changelog 58 | 15 Dec | 118 |
| 60. Fixes from the review of changelog 59 | 15 Dec | 119 |
| 61. Submission preparation | 15 Dec | 119 |
| 62. New name: Pulse | 15 Dec | 119 |
| 63. Published as Pulse, with a temporary timer | 15 Dec | 119 |
| 64. Please check, grouped by what is missing | 16 Dec | 119 |
| 65. Recording timer removed | 16 Dec | 119 |
| 66. Fixes from the review of section 64 | 16 Dec | 119 |

---

## 0. Definitions written before building

- [rules.md](rules.md) (what "stuck" means) and [done.md](done.md) (what "done" means) were written before any code. rules.md was left unchanged as that record until 15 Dec, when one sentence in section 5 (§51) and then parts of sections 3, 4, 5 and 7 (§58–60) were updated; the original is in the git history, commit `5bc093d`. done.md was replaced on 14 Dec by the product owner's revised definition of done; the original is in the git history (commit `5bc093d`). Everything decided later is in [decisions.md](decisions.md).

## 1. Scoping with the agent

I asked the agent to read the brief, my rules and the sample CSV, and to tell me its plan and questions **before writing any code**.

It found, and I confirmed:
- Three date formats, and rows with no date.
- Every Electrician row has no hiring manager, which means one role nobody was assigned to, not random gaps.
- One exact duplicate (Hana Lee, HVAC).
- Two candidates (Rosa Lopez, Tara Reyes) whose later row is an *earlier* stage. My original "latest date wins" rule would have silently reset Tara from Offer Sent to New candidate.
- Assessment scores that don't match the status.

My answers became decisions 1–8 in [decisions.md](decisions.md):
- The report date defaults to today and is shown large.
- Rows whose status went backwards go to manual review, not "latest wins". **This changes rules.md** (decision 2).
- Score/status mismatches are flagged.
- The user can add managers and their email addresses.
- A job → manager choice can be remembered for future weeks.

## 2. First working version

- A single `index.html` that runs from disk with no install, with all rules in [src/core.js](src/core.js) so the tests can run them directly.
- It handles messy columns, dates, duplicates and conflicts, groups stuck candidates by manager, and makes copyable email drafts plus .txt/.csv downloads.
- Unassigned candidates get their own section with a manager picker. Choices never change the export file.
- A line on the page accounts for every row ("47 rows → 44 applications…").
- Tests: sample, messy file, empty, header-only, missing column, semicolon-separated, the 7-vs-8-day boundary, and a generated 12,000-row file (about 0.2 s).
- **Bugs caught before handing over:**
  - `31/02/2026` was labelled "day-first" instead of invalid.
  - A lowercase spelling of a manager's name showed as a separate person (now decision 10).
  - Two identical rows with no email were shown twice with no warning (now decision 8).
  - The tags said "13 stucks".
- Evidence: `sample.png`, `assign.png`, `messy.png`, `empty.png`, `missing.png`, `large.png`.

## 3. Navigation and settings

Four requests I made after using the page myself:

1. **Sidebar menu.** All sections are on the left, with count badges and a link to each manager's email. It follows the scroll, and on a phone it collapses to **☰ Menu**. (`sidebar.png`, `sidebar-mobile.png`)
2. **Hide the menu.** The page remembers the choice. (`sidebar-hidden.png`)
3. **Show/hide button in a consistent place.** The "show menu" button had appeared on the right while the menu lives on the left, which was confusing. It now sits top-left in both states, and a duplicate hide link was removed.
4. **Settings off the main page.** Settings only opens from the menu. The report stays loaded, and changes apply straight away. (`settings.png`)

## 4. Upload log

**Asked for:** processing was too fast to follow, so I wanted a window explaining what happens to the file.

- A step-by-step log: columns matched, dates read by format, duplicates merged, conflicts, multi-job applicants, mismatches, rules applied, emails drafted, and "every row accounted for".
- Warnings are marked **!** in amber. A file that can't be used stops at the problem in red with a plain reason.
- It can be skipped, reopened from the menu, or turned off.
- **Found while building it:**
  - The sample has **5** rows with no date, not 6 as the agent first said. decisions.md was corrected and a test now checks the count.
  - Earlier log lines replayed their animation every time a line was added. Fixed.
  - Styling from another window leaked into this one. Fixed.
- Evidence: `upload-log-running.png`, `upload-log-finished.png`, `upload-log-error.png`

## 5. Fix missing details window

**Asked for:** let the office manager fill in missing statuses, dates, scores and hiring managers **before** any manager lists are created. ([decision 13](decisions.md))

- **First version:** one candidate per screen.
  - The agent changed my suggested order to status → date → score → manager, because a filled-in date can make a candidate newly stuck and so newly need a manager. I accepted this.
- **My feedback:** "not user friendly, too many clicks." **Rebuilt** as one table per kind of detail, with an input on every row. Leave a row blank to skip it. Managers are grouped by job with **Set all to**.
  - On the sample this went from about 13 screens to 3, with the same results.
- Bad input (a date after the report date, a score over 100) turns the row red, and nothing is saved until it is fixed.
- Typed values apply to this report only, are marked on the candidate, and can be undone. The export file is never changed.
- **My report:** "I don't see where I can assign hiring managers."
  - **Cause:** a saved Electrician rule from my own testing was filling them in, so that screen was skipped and the rule couldn't be seen.
  - **Fix:** the managers screen now always appears when the file has blank managers. Rows filled by a saved rule are marked "from your saved rule" and can be changed. (`fix-manager-rule.png`)
- **Settings menu simplified:** three Settings links became one **⚙ Settings** link.
  - Also fixed: links to managers' emails stayed in the menu while the lists were held back, and did nothing when clicked.
- Evidence: `fix-date.png`, `fix-status.png`, `fix-manager.png`, `fix-summary.png`, `fix-gate.png`

## 6. Shorter emails

**Asked for:** the emails were too long. Make them a compact table with the most overdue candidate on top.

- One row per candidate: candidate, job, status, days waiting, **overdue by**, and a short next step.
- Sorted by **days past that status's limit**, not raw days waiting. For example, 16 days against a 3-day limit ranks above 19 days against a 7-day limit. The page list and the CSV use the same order.
- **Copy email** keeps the table when pasted. **Open in email app** can only carry plain text, so it opens a one-line-per-candidate version.
- New tests cover the ordering, the table, and names with special characters.
- **Not verified:** pasting into a real Gmail or Outlook window.
- Evidence: `email-preview.png`

## 7. Rows that disagree

**Asked for:** let the office manager resolve the "Needs a human check" cases caused by conflicting rows, inside the fix window. ([decision 14](decisions.md), which updates decision 2)

- The agent pointed out that these are **not** people applying to several jobs, which was already handled correctly. They are two rows for the **same** job that disagree.
- A new first screen shows each conflicting candidate's rows as options, plus "Skip for now". It covers status going backwards, two statuses on the same date, and two different managers.
- The choice applies to this report only, so it is asked again on the next upload. Nothing is ever resolved automatically.
- The manager's email notes "2 records found; using Interview Scheduled (17 Nov 2026)". Choices can be undone, which puts the candidate back in review.
- Evidence: `fix-conflict.png`

## 8. On-track list in emails

**Asked for:** emails didn't show candidates who are on track.

- Each email now has a smaller **On track** table below the stuck one, sorted by least time left ("1 day left", "last day"), so managers see who is about to slip.
- If nobody is stuck, the email says so and still lists the on-track candidates.
- **Known limit:** on-track candidates with no hiring manager are in no email. On the sample that is 4 Electrician candidates until a manager is assigned.
- Checked by hand against the sample (report date 1 Dec 2026).
- Evidence: `email-preview.png` (updated), [evidence/test-output.txt](evidence/test-output.txt) (28 of 28 pass)

## 9. Fixes from the independent QA review

**Background:** an independent QA agent ran 82 probes against the core logic: 63 passed and 19 failed ([qa/TEST-PLAN.md](qa/TEST-PLAN.md)). I asked the development agent to check each finding **before fixing anything**. It reproduced every claim with its own inputs. It agreed with the QA severities, and noted that the unquoted-comma case was worse than reported: there was no warning at all. It also found two problems QA had missed: the fix window would list over 1,000 rows on a 12,000-row file, and Windows-1252 files lost their accents.

**My decisions:** fix everything. Hired and Withdrawn count as finished by default. No cap on the fix window, because a "show more" button could be missed.

What changed ([decisions 15–21](decisions.md)):
- **Stray quote marks** (critical): a quote inside a value is now plain text. A quote that never closes is caught: the "accounted for" line now checks the file's real lines, counts any swallowed lines, and sends that row to review.
- **People sharing an email** (critical): rows are only merged when the email, job **and name** match. People on a family email or `n/a` are kept apart and flagged.
- **Saved picks:** a manager picked for a candidate with no email is no longer saved against a row number. Saved picks unused for 30 days are forgotten.
- **Placeholders:** `N/A`, `TBD`, `-`, `none` and `Unassigned` are treated as blank, so there are no more "Hi N/A," emails.
- **Day-first files:** the date style is decided for the whole file. A real UK export is read day-first, and dates that could go either way are marked. One or two day-first dates in a US file are treated as typos and flagged.
- **Damaged rows** (e.g. an unquoted comma in `Smith, Joe`): sent to review, and the shifted "manager" is ignored, so there is no fake "Plumber" manager.
- **Implausible dates** (e.g. `1/1/1970`) go to review instead of showing 20,788 days overdue. A year written `0026` is no longer read as 2026.
- **Finished statuses:** Rejected, Hired and Withdrawn by default. More can be added in Settings.
- **On-track candidates with no manager** are now listed in "No hiring manager" and in the fix window, not just counted.
- **Headings:** "Hiring Manager Name" and "Assigned To" are recognised as the manager column. Manager names that differ only by punctuation count as one person. Look-alikes ("M. Torres", "Torres, Mike") trigger a warning.
- **Wording:**
  - The email says why a record is being checked (e.g. "conflicting records"), not always "missing details".
  - "Send Assessment" no longer claims the assessment was sent.
  - "Interview Scheduled" no longer assumes the interview has happened.
  - A manager with nobody stuck gets the subject "No follow-ups needed". "Torres, Mike" is greeted "Hi Mike,".
- **Windows-1252 files** (saved by Excel) are read correctly.
- **The fix window on big files:** every row is still listed. A **Find a candidate** box and **Fill blank rows** (for dates and statuses) were added.

**Caught during the fixes:** the agent's first "date style per file" rule flipped a whole file to day-first after a single typo, and counted impossible dates like `31/02` as evidence. Both were fixed before handover. A test failure also showed that the email called a missing *date* a missing *status*. Fixed.

**How it was checked:**
- 48 automated tests pass: the 28 existing tests, plus [tests/qa-regressions.test.js](tests/qa-regressions.test.js) with one test per QA finding.
- The QA agent's own probes now pass 81 of 82 ([evidence/qa-probes-after-fixes.txt](evidence/qa-probes-after-fixes.txt)). The remaining one, CS-09, expects Hired and Withdrawn to go to review, which conflicts with my decision that they count as finished. **The probe is out of date, not the tool.**
- In headless Chrome:
  - the QA test files (`tests/fixtures/stray-quote.csv`, `day-first.csv`, `windows-1252.csv`, `qa-mix.csv`)
  - Settings → finished statuses
  - saved picks for row-number candidates staying unsaved
  - all earlier sessions rerun
- On the 12,000-row file, measured in real time: the page is ready in about 0.5 s, each fix-window screen opens and saves in under 1 s, and a full session takes about 4 s ([evidence/large-file-timings.txt](evidence/large-file-timings.txt)).
- **Still not verified:** pasting into Gmail or Outlook, other browsers, a clean-machine setup, and the QA agent's own UI test plan.
- Evidence: `qa-stray-quote.png`, `qa-fix-tools.png`, `qa-finished-statuses.png`

## 10. Multiple applications or rows

**Asked for:** a section where applicants with several applications or rows are dealt with in one place. I gave the agent screenshots of the people in the sample with more than one row, and it asked clarifying questions first.

**My answers:**
- Overview plus actions.
- Emails should name the other job, its manager and its status.
- The section lives on the report page.
- Exact duplicates are shown, marked as merged. ([decision 22](decisions.md))

What changed:
- A new **Multiple applications or rows** section, with a menu link and count. On the sample it lists the same 7 people as my screenshot: Eli Kim, Hana Lee, Ivan Santos, Lena Lee, Pia Lee, Rosa Lopez and Tara Reyes.
- Each person shows every application: job, status, days waiting, outcome, manager, and **what the tool did with the rows**. The options are separate application, identical rows merged, latest row used, rows disagree, or row chosen by me.
- Where rows disagree, **Choose the right row** opens the fix window at that screen. Once chosen, the row shows the result with an **undo** link.
- Candidates with no manager have an "assign" link to the No hiring manager section.
- The emails now say, for example, "Also applied for Office Assistant (Dana Wu · Assessment Completed, 5 days)".

**Caught during the change:** the first version quoted an unconfirmed status for an application whose rows still disagree (Rosa's Plumber rows). It now says "record being checked" in the email. On the page it shows both claimed statuses ("Interview Scheduled / New candidate") until a row is chosen.

**Checked:**
- 50 automated tests pass, including new ones for the grouping and the email note.
- In headless Chrome: the section and its menu count, Choose the right row → pick a row → the section updates → undo, and the notes in the emails.
- Evidence: `multi-rows.png`

## 11. Review or delete rows in the fix window

**Asked for:** right after "Rows that disagree" in the Fix missing details window, a step showing the Multiple applications or rows section, where I can review each applicant, spot errors and delete a row. The agent asked clarifying questions first.

**My answers:**
- A delete lasts for this report only.
- Each row gets Keep or Delete, nothing more.
- All applicants with multiple applications are listed, because the point is to catch possible errors with the applications.
- Deleted rows are shown as "removed by you". ([decision 23](decisions.md))

What changed:
- A new step 2, **Multiple rows**, in the fix window. It lists each person with every line of the file: job, status, date, manager and score, plus a note such as "Exact copy of line 5", "Same job as line 48 but the rows disagree" or "Separate application for a different job".
- Likely mistakes are tagged **possible error**. On the sample that is 5 rows across Hana Lee, Rosa Lopez and Tara Reyes, and **Only show possible errors** narrows the list to them.
- **Delete** strikes the row through. On save, the row is left out of the lists but still counted: the line check reads "… 2 rows removed by you for this report", and the row appears as "removed by you" with an **undo** in the section and under "Details you filled in".
- A **Review or delete rows** button on the report section opens the step directly.

**Checked:**
- 52 tests pass, including new ones for the row notes and for deleting. Deleting Tara Reyes's "New candidate" row resolves her disagreement, and deleting Hana Lee's copy changes nothing but the counts.
- In Chrome:
  - The step comes second.
  - 7 people, 16 rows, 5 possible errors.
  - Deleting lines 47 and 24 takes Tara out of "Needs a human check".
  - Back keeps the deletes.
  - Undo brings Tara back.
- QA probes are unchanged at 81 of 82.
- Evidence: `multi-rows-review-step.png`

**Caught during the change:** after a delete, the line check still said "3 rows combined with another row", because it counted the deleted rows as combined. It now subtracts them, so the numbers add up.

## 12. Suggested deletions

**Asked for:** I had already picked Interview Scheduled (line 6) for Rosa Lopez under "Rows that disagree", but the Multiple rows step still marked both of her Plumber rows "possible error". It should tell me that the New candidate row (line 48) is the error and suggest deleting it. The agent asked clarifying questions first.

**My answers:**
- Suggest the delete, plus a "Delete all suggested" button.
- Exact copies are suggested for deletion too.
- The row I picked gets a "your choice" tag, not an error. ([decision 23](decisions.md))

What changed:
- The row I picked shows a green **your choice** tag: "The row you chose under 'Rows that disagree'; this one is used."
- The row I didn't pick shows **suggested: delete**: "Likely error: you chose line 6 (Interview Scheduled) under 'Rows that disagree' instead." Exact copies, like Hana Lee's line 47, are suggested the same way.
- Rows still on Keep get a red-tinted Delete option. **Delete all suggested (N)** sets them all to Delete in one click, and nothing is removed until Save.
- Rows that disagree with no pick yet (Tara Reyes) stay "possible error", because the tool can't know which one is wrong.

**Checked:**
- 52 tests pass. The multiple-rows test now covers the pick → "your choice" / "suggested: delete" case.
- In Chrome: picked line 6 → the step shows 2 suggested → **Delete all suggested** sets lines 47 and 48 to Delete and leaves Tara's rows alone → after Save, "2 rows removed by you".
- Evidence: `multi-rows-review-step.png` (updated)

**Found afterwards (by me):** the "Ready to create the lists" summary showed 7 lines reading "?: row". The Multiple rows step saved each person it had listed as a "filled in" item, but the summary only knows how to name applications. Reviewed people are no longer recorded. The summary now has a **Removed from this report** list (e.g. "Hana Lee (HVAC Technician): line 47 removed") and skips anything it can't name. Checked in Chrome on the full window: no "?" lines, 2 removed rows listed, 52 tests pass.

## 13. Manager email check

**Asked for:** a screen in the fix window that checks every manager in the CSV file, shows whether their email address has been captured, and lets me add it if not.

What changed:
- A new last screen, **7. Manager emails** ([decision 24](decisions.md)). It comes after Hiring managers, so managers I assign there are included.
- Each manager row shows how many open (and stuck) candidates they have this week, a **saved** / **not saved** tag, and an email box. A saved address can be changed here too.
- **Only show missing addresses** narrows the list. Managers without an address are listed first.
- An address without "@" and a dot turns red and is not saved.
- The step chip says "(1 missing)" until every manager with candidates has an address. The summary names anyone still missing; that never blocks the lists.

**Checked in Chrome** (no new automated test; this is a screen, and the address storage was already in place):
- The sample's 2 managers, Dana Wu and Mike Torres, both start as not saved.
- "not-an-email" is refused.
- A valid address is saved and remembered, and shows as "saved" after going Back.
- The chip and summary still name Mike Torres.
- 52 tests still pass.
- Evidence: `manager-emails-step.png`

**Fixed while building:** the search box on this screen said "Find a candidate"; it now says "Find a manager".

## 14. Easier-to-read Multiple rows screen

**Asked for:** keep the step order as it is (I weighed the agent's suggestion and an alternative of my own, and decided against both), but make the Multiple rows screen easier to read; the descriptions looked messy.

What changed:
- **A real table.** Each file line is one row, with Line, Job, Status, Status date, Manager and Score in aligned columns, instead of a run-on "· · ·" sentence.
- **One heading row per person:** name, email, "3 rows, 2 jobs", and a tag: **looks fine**, **N to check** or **N suggested for deletion**. People with something to look at are listed first.
- **Short notes, only when needed:** "Exact copy of line 5", "You chose this row in step 1", "Not chosen in step 1 (you chose line 6, Interview Scheduled)" and "Disagrees with line 25. Delete the wrong one, or pick in step 1". Rows for different jobs have no note.
- **Simpler wording:** "possible error" is now **check**. The intro is a few counts plus one sentence: "Rows for different jobs are normal. Only delete a row that is a mistake."
- **Keep / Delete** is a two-part switch. Delete turns solid red, and the row is struck through.
- The counter says "7 people", not "7 candidates".

**Checked:**
- 52 tests pass. The row notes now carry a `kind` (copy, conflict, chosen, not-chosen, used, older, separate, removed), and the tests check those instead of the wording.
- In Chrome, deleting, Delete all suggested, the filter, Back, undo and the summary all still work.
- Evidence: `multi-rows-review-step.png` (updated)

## 15. Plain step names

**Asked for:** names that anyone can understand; "Rows that disagree" read like something only a data person would say. The agent suggested names, and I chose my own ([decision 25](decisions.md)):

| # | Before | Now |
|---|---|---|
| 1 | Rows that disagree | Clashing details |
| 2 | Multiple rows | Multiple applications for the same candidate (button: "Multiple applications") |
| 3 | Status | Missing status |
| 4 | Status dates | Missing status dates |
| 5 | Scores | Missing scores |
| 6 | Hiring managers | No managers assigned |
| 7 | Manager emails | No manager email |

The same words are carried through everywhere:
- the report section heading;
- the "Pick the correct details" button and the "clashing details" tag;
- the notes in step 2, e.g. "Not picked under 'Clashing details' (you picked line 6, Interview Scheduled)";
- the step 1 instructions ("listed twice for the same job with different details… pick the correct details");
- the README.

**Checked:** 52 tests pass. The screenshot shows the new names on the step buttons. Evidence: `step-names.png`

## 16. Faster, plainer upload log

**Asked for:** the upload log felt too long (the agent measured about 8 seconds: 18 lines at 0.45 s each). Make it 3 seconds at most, use short, plain wording, and rename **See results** to **Review Data**.

What changed:
- **3 seconds at most.** The log works to one finish time, 2.5 seconds after the file is chosen, and that includes reading the file. If the page is busy (a big file), the remaining lines speed up to catch up. A line is never shown slower than 0.3 s.
- **Fewer, plainer lines.** On the sample there are 12 instead of 18, for example:
  - "Opened your file: 47 candidate rows found"
  - "Removed 1 duplicate (Hana Lee)"
  - "2 candidates have clashing details"
  - "12 scores do not match the status"
  - "10 candidates have no manager"
  - "Drafted 2 emails (nothing is sent yet)"
  - "Done. Every row is accounted for"
- **Lines that only described the tool's working are gone:** separators, column matching, date formats, and "work took 27 ms". Long name lists are gone too; the details are on the page.
- **The button now reads Review Data.**

**Measured in real time in Chrome**, from choosing the file to the last line:

| File | Lines | Time |
|---|---|---|
| sample | 12 | ≈ 2.5 s |
| messy test file | 14 | ≈ 2.5 s |
| 12,000-row file | 10 | ≈ 2.1–2.5 s |

**Caught while measuring:** the first version took 3.2 s on the 12,000-row file. Building the large page held up the timer, which was fixed by timing every line against the finish time.

52 tests pass. Evidence: `upload-log.png`

## 17. Status date in the emails

**Asked for:** while checking the system's accuracy against the email, I wanted to see each candidate's status date in the table (from the CSV, or the date we entered), and "Waiting" renamed **Total wait time**. The agent asked clarifying questions first.

**My answers** ([decision 26](decisions.md)):
- Total wait time stays as days in the current status.
- Typed-in dates are shown with a small mark.
- Dates are written like "12 Nov 2026".
- The column goes right after Status.

What changed:
- Both email tables (stuck and on track) now have a **Status date** column and a **Total wait time** column.
- A date I typed in under "Missing status dates" shows as "20 Nov 2026*", with the footnote "* Status date added by the office; it is not in Discovered." Dates from the file have no mark, and if none were typed in there is no footnote.
- The plain-text version (used by "Open in email app") reads, e.g., "Interview Requested since 11 Nov 2026, 31d, 28d overdue".

**Checked:**
- 53 tests pass. A new test covers the typed-in date and the footnote; the email test checks the new columns and that "Waiting" is gone.
- QA probes are unchanged.
- I checked the rendered email by hand: 11 Nov to 12 Dec is 31 days, and Lena Lee's typed date of 20 Nov gives 22 days.
- Evidence: `email-status-date.png`

**Follow-up (my request):** in the Multiple applications step, a row with no hiring manager said "none". It now says **No manager assigned yet**. If I have assigned a manager in the tool (or a saved rule has), it shows that name with "(assigned by you)" instead. Checked in Chrome: Eli Kim's Electrician row (line 45) showed "No manager assigned yet", then "Dana Wu (assigned by you)" after I assigned her.

## 18. Clearer summary of changes

**Asked for:** the "Ready to create the lists" summary was a long bullet list ("Lena Lee (HVAC Technician): status date"), hard to take in. I asked for a table that shows the changes quickly.

What changed:
- **Counts at the top:** "13 details filled in", "2 rows removed", "6 still missing", and "All manager emails saved" (or how many managers have no address).
- **One table**, with Candidate, Job and What changed columns, grouped under each step's name. Each row shows the new value:
  - "Status date → 25 Nov 2026"
  - "Score → 80"
  - "Hiring manager → Dana Wu"
  - "Used line 6 (Interview Scheduled, 17 Nov 2026)"
- **Rows removed** have their own red group: "Removed line 47 (Send Assessment)".
- **Skipped items** go in an amber "Skipped: still missing" group, e.g. "Status date still missing" or "Still no hiring manager".
- **The step buttons on this screen show "(N missing)"** for anything skipped. Before, they showed ✓, which contradicted the new count.

**Checked in Chrome:**
- A full run: picked a row, deleted 2 suggested rows, filled in a date, a score and a manager for 10 candidates, and added the emails.
- Another run with everything skipped.
- The counts, groups and step buttons agree (1 + 4 + 1 = 6 missing).
- 53 tests pass.
- Evidence: `fix-summary-table.png`

## 19. Score not found / retake needed

**Asked for:** in Missing scores, a way to record that the score couldn't be found, or that a retake is suggested because something went wrong with the assessment. The agent asked clarifying questions first.

**My answers** ([decision 27](decisions.md)):
- A retake makes the candidate stuck now, with the next step "Arrange a retake".
- Score not found is judged as usual, with a note in the email.
- Either choice can have an optional short reason.
- These choices last for this report only.

What changed:
- Each row in Missing scores now has an **"or…"** menu next to the score box, with **Score not found** and **Retake needed**.
  - Choosing one greys out the score box and shows a **Reason (optional)** field.
- In the manager's email:
  - **Retake needed:** the next step reads "Arrange a retake", with the note "Retake suggested by the office: test crashed". If the normal 2-day limit hasn't passed yet, Overdue by shows "—" instead of "0 days".
  - **Score not found:** the note reads "Score not found in Discovered".
- The summary and "Details you filled in" show the choice and reason, and the "Details you filled in" entry has an undo.
- The toast says "Saved 2 score entries".

**Checked:**
- 54 tests pass. A new test covers both choices and the email text, and checks that a typed score wins over a choice.
- In Chrome: picked Retake needed (reason "test crashed") for Rosa Lopez and Score not found for Pia Lee. Both appeared in the summary and in "Details you filled in". Rosa's row in Mike's email read "Arrange a retake" with the note.
- Evidence: `missing-scores-retake.png`

## 20. "Open in email app" did nothing

**Reported by me:** clicking **Open in email app** did nothing.

**Cause (found by the agent):** the button put the whole email into an email ("mailto:") link. Windows silently ignores links longer than about 2,000 characters. On the sample, Dana Wu's link was 4,000 characters and Mike Torres's 2,291, so neither opened, and no error was shown. The warning it showed for long emails also pointed to a button that doesn't exist ("Copy email text").

**Fix:**
- The button now copies the full email, with its table, the same way **Copy email** does.
- It then opens a new message with only the address and subject filled in. The link is now about 120 characters.
- A message says: "Email copied. In the new message, click in the body and press Ctrl+V. (If no email app opens, paste it into Gmail or Outlook on the web.)" Longer messages now stay on screen longer.
- The button is renamed from "Open in email app (plain text)" to **Open in email app**, because the pasted email keeps its table.

**Checked:** in headless Chrome, with no JavaScript errors; the new link lengths were measured. **Not checked:** your own email app opening, which needs a real click on your computer.

## 21. Table as a picture, plus a PDF

**Asked for:** instead of text, send the table as a picture, so it is seamless and easy for the user. The agent asked clarifying questions first.

**My answers** ([decision 28](decisions.md)):
- The email app varies.
- The goal is both fewer steps and the same look everywhere.
- Picture and PDF.
- I want one click that gives a composed message with the picture and the PDF.
- The picture replaces the text table.
- The PDF holds the same content as the email.
- Keep a "Copy as text" fallback.

The agent explained that a page running from disk can't attach files in Gmail or web Outlook, which needs a server signed in to the account. I chose a ready email file plus a web fallback.

What changed (new file `src/export.js`, no libraries):
- **Open ready email** downloads a draft email file. Opened in Outlook desktop, it is a new message with To, Subject, the greeting, the table picture in the body and the PDF attached.
- **Copy email** is for Gmail and web email: it copies the greeting, the picture and the sign-off. **Download PDF** gives the attachment.
- **Copy as text** keeps the old text-table email. "Open in email app" and "Download .txt" are gone; the new buttons replace them.
- The **picture** is drawn in the browser. It shows up to the 40 most overdue candidates, and says when there are more.
- The **PDF** is landscape and lists every candidate. Its header repeats on each page, and each page has a "Page N of M" number. The 12,000-row file gives a 276-page PDF in about 0.1 s.
- The email preview on each card now shows the picture version.

**Checked:**
- 58 tests pass. Four new ones (`tests/export.test.js`) cover:
  - PDF structure: every internal reference is correct, every name is present, the header repeats on each page;
  - accents and brackets;
  - the 40-row limit on the picture;
  - the email file: To, Subject, X-Unsent, the picture linked in the body, and the attached PDF decoding back to the same bytes.
- In Chrome:
  - the buttons produced the PDF (16 KB) and the email file, with no errors;
  - the PDF opens in Chrome's viewer;
  - the picture renders, with the encoding checked.
- Evidence: `email-image-version.png`, `followup-pdf.png`, `followup-list-dana-wu.pdf`

**Not checked here:**
- opening the email file in Outlook, Thunderbird or Apple Mail;
- pasting the picture version into Gmail.

**Caught during the change:** the picture first came out at about 780 KB for 17 rows. At 1.5x resolution it is about 530 KB and still sharp.

## 22. "Send with…" Gmail / Outlook / Apple Mail

**Asked for:** "Open ready email" worked for me, but I didn't like that it downloads a file I then have to open. I want one click, and the user picks Gmail, Outlook or Apple Mail. The agent first set out what a page run from disk can and can't do in each app, then asked clarifying questions.

**My answers** ([decision 29](decisions.md)):
- One paste is fine for web email.
- The menu shows all four apps.
- Remember the choice, with a "change" link.
- Show a one-time tip for opening downloads automatically.

What changed:
- The main button is **Send email…**. It opens a menu: **Gmail**, **Outlook on the web**, **Outlook (desktop app)**, **Apple Mail**, with "Remember my choice" ticked.
- Once a choice is remembered, the button reads **Send with Gmail** (and so on) and goes straight there. **change** brings the menu back.
- **Gmail / Outlook on the web:** opens the compose window with To and Subject filled in, copies the email (greeting and table picture) for one Ctrl+V, and downloads the PDF to drag in.
- **Outlook desktop / Apple Mail:** downloads the ready email (picture in the body, PDF attached). The first time, a tip explains Chrome's "Always open files of this type", so the message opens straight away after that.

**Checked in Chrome** (the new tab and downloads were captured, not really opened):
- The first click opens the menu.
- Gmail opens the compose link with `to=dana@example.com` and the subject, and the PDF is downloaded.
- After that, the button says "Send with Gmail" and skips the menu.
- "change" opens the menu.
- Outlook desktop downloads the email file and shows the tip once.
- Outlook on the web with "Remember" unticked leaves the remembered choice alone.
- No errors; 58 tests pass.
- Evidence: `send-with-menu.png`

**Not checked here:**
- that Gmail and Outlook really open signed in to the right account;
- that the pasted picture survives in each app.

## 23. Sending the emails inside the fix window

**Asked for:** add the email sending to the Fix missing details window, so the user is guided from start to finish. The agent asked clarifying questions first.

**My answers** ([decision 30](decisions.md)):
- It comes after the summary.
- One manager at a time.
- Clicking Send marks the email as sent automatically, with undo.
- Managers with nobody stuck still get an email (their on-track list).

What changed:
- A new last step, **8. Send emails**. The summary's button is now **Next: send the emails →**. It creates the lists on the page and opens the first manager. "Skip everything left" also leads here.
- Each screen shows the manager, To, the subject, a preview of the picture email and the **Send with…** button (the same menu as on the page).
- After Send, the screen shows **Sent ✓** (app and time) with **undo**, plus a one-line reminder of what to do in the email app.
- **Next manager →** and **← Back** move between managers. A row of names at the top jumps to anyone; sent names turn green.
- No saved address: **Add it in step 7** goes back to that screen. Saving there returns through the summary to the same manager.
- **All done** screen: a table of who was sent and who wasn't, with **Open** to go back to any of them. **Close** shows "N of M emails sent".
- On the page: **Send them one by one** above the emails opens the step at the first unsent manager. Each email card shows "Sent ✓ … undo", and the menu ticks sent managers.
- Messages now appear on top of the open window, not hidden behind it.

**Checked in Chrome** (the new tab and downloads were captured, not really opened):
- Skip-all leads to manager 1 of 2, and the lists appear on the page.
- Send with Gmail marks Dana sent: the chip reads "8. Send emails (1 of 2 sent)" and the name chip gets a ✓.
- Next, Back, and undo work.
- The All done table shows 1 of 2 sent; Open jumps back to that manager.
- Back from manager 1 returns to the summary, and Next returns to sending.
- Close leads to the toast "1 of 2 emails sent…". The card and the menu show the mark, and undo on the card clears it.
- "Add it in step 7": saving an address returns to the same manager with the address filled in.
- No errors; 58 tests pass.
- Evidence: `send-emails-step.png`

## 24. Result boxes on the summary

**Asked for:** show the page's summary boxes (the "dashboard") on the fix window's summary.

What changed:
- The summary now opens with **This week's results, with your changes**: the same seven boxes as the top of the page and the line-count check. They are recalculated with everything filled in or removed so far, so they show what the lists will contain.
- Below that, under **What you changed**, are the pills and the table of changes, as before. The table is a little shorter so the boxes and the button fit on screen.
- Fixed in passing: after **Skip everything left**, the summary said "Nothing needed changing" even though details were still missing. It now says how many are still missing and where those candidates go.

**Checked in Chrome:**
- With 13 details filled in and 2 rows removed, the boxes show 35 stuck, 5 to check and 0 with no hiring manager, matching the page behind.
- With skip-all, the boxes and the new message appear.
- No errors; 64 tests pass (58 plus 6 added in a separate session for the QA round 3 fixes).
- Evidence: `fix-summary-dashboard.png`

## 25. Fixes from QA round 3 (written by the QA agent)

> **Who wrote this code:** the independent **QA agent**, not the development agent. **It has not yet been reviewed by the development agent or by an independent reviewer.** These changes were made at 01:24–01:27, a few minutes *before* §24. They are recorded here because §24 was written up first.

**Asked for:** QA round 3 ([qa/round3/ROUND3-REPORT.md](qa/round3/ROUND3-REPORT.md)) found that three High problems from round 2 were still there, plus two new Medium ones. I asked the QA agent to fix those five: "go ahead and fix N1 N2 N3 R3-1 R3-2".

**Choices QA made that I still need to confirm:**
- **R3-1:** managers whose candidates are all finished get no email, rather than keeping the email and changing step 7's wording. ([decision 34](decisions.md))
- **R3-2:** letters the PDF can't print lose their accent rather than becoming "?". ([decision 35](decisions.md))
- The detection limits in N1 (four conditions) and N2 (80% of rows, at least 2) are also QA's. ([decisions 31–32](decisions.md))

What changed:
- **N1, line breaks inside quoted values** ([decision 31](decisions.md)). A Notes cell typed over two lines is now a normal row. Before, that candidate went to "Needs a human check" and their manager was ignored.
  - It is still treated as a stray quote if the quote never closes, the row has too many values, a name, status or status date contains a line break, or a line inside the value looks like a whole row.
  - The line check counts these as "wrapped" lines, for example "1 extra line inside quoted values, such as a note typed over two lines (read as part of their row)".
- **N2, an extra empty value at the end of every row** ([decision 32](decisions.md)). Before, such a file sent every candidate to review, so no emails were drafted.
  - When nearly every row ends with the same empty extra value(s) the headings don't have, they are ignored, and the page notes: "Every row ends with an extra empty value that the column headings don't have (a common export quirk); ignored."
  - A row with even more values (an unquoted comma in a name) still goes to review.
- **N3, the upload log's last line** ([decision 33](decisions.md)). Before, it always ended "Done. Every row is accounted for". Now:
  - red "Done, but the line count does not add up" if the line check fails;
  - amber "Done, but N lines were run together by a stray quote mark" if lines were swallowed;
  - "Done. Every row is accounted for" only when that's true.
- **R3-1, managers with only finished candidates** ([decision 34](decisions.md)). They no longer appear in "Emails to send" or step 8 with an empty "No follow-ups needed" email. This now matches step 7, which says "only finished candidates (no email this week)". Managers with on-track or to-check candidates still get an email.
- **R3-2, names in the PDF** ([decision 35](decisions.md)).
  - Š, Ž, Œ, š, ž, œ and Ÿ now print exactly. Before, they printed "?".
  - Other accented letters lose the accent (Łukasz → Lukasz, ő → o, ș → s). Chinese and emoji still print "?".
  - When letters were changed, the PDF shows an amber line saying so, and the page's Download PDF, Send with… and ready-email messages name up to 3 affected names.
  - The picture in the email always showed names correctly and is unchanged.

**Checked:**
- **Tests:** 64 pass. `npm test` now runs 4 files, including the new [tests/qa-round3-fixes.test.js](tests/qa-round3-fixes.test.js). It has 6 tests: one per fix except N3, plus guards that real stray quotes and unquoted commas are still caught. QA reports that the only change to an existing test is one expected count (`wrappedLines: 0`) in `tests/core.test.js`.
- **N3 has no automated test.** QA checked it in the browser (check A-N3).
- **QA's browser checks:** N1, N2, N3 and R3-1 pass ([qa/round3/after-fixes/](qa/round3/after-fixes/)). A 2,000-run count check found no violations.
- **Re-run after §24 changed the page:** QA re-ran everything on the current build. All five fixes still work, and no earlier result changed ([qa/round3/after-dashboard/SUMMARY.md](qa/round3/after-dashboard/SUMMARY.md)).
- **Checked again by the documentation agent** (13 Dec, about 10:00), by running the code on small test files:
  - N1, N2 and R3-1 behave as described above, and the guards still catch a line break in a name, an unclosed quote and an unquoted comma.
  - The PDF output matched R3-2 for Š, Ž, Œ, Ÿ, Ł, ő, ș, Chinese and an emoji.
  - N3 was checked by reading the code.
- **Still not done:** a review of this code by the development agent or an independent reviewer.
- **Still open from QA round 3:** R3-3 to R3-11, all Low, and the round 2 items N4 to N13. See the QA report.

## 26. Review of the QA agent's fixes (§25)

**Asked for:** review the five fixes the QA agent wrote into the code (N1, N2, N3, R3-1, R3-2) before submission.

**How:** I read every edit the QA agent made, taken from its session log (13 Dec, 01:24–01:27), and the code as it stands now. Then I re-ran all of QA's checks: the probes, the round 2 probes, the attack script and the acceptance runner.

**Verdict: all five are sound.** No changes to their logic.
- **N1 (line breaks inside quoted values):** the four conditions are reasonable, and each errs towards "stray quote", so a doubtful row goes to review rather than being trusted. A note line holding many commas is read as a swallowed row; that is a safe mistake.
- **N2 (extra empty value at the end of rows):** the extra value is dropped only when most rows share it and it is empty. A row with an unquoted comma is still caught. One small wording point: the note says "Every row ends…" even when only most rows do. This is cosmetic and left as is.
- **N3 (upload log's last line):** correct. Its message pointed to "Needs a human check", which is renamed now (§27).
- **R3-1 (managers with only finished candidates):** correct. You then asked for these managers to stay visible, so I changed how they are shown (§27, decision 34).
- **R3-2 (letters in the PDF):** correct, including emoji (one "?" each) and the note naming affected names. Letter widths for accented letters are estimated, so a long accented name can sit slightly wider than measured. Low impact.

Decisions 31–35 now say "reviewed by the development agent". You confirmed 35.

## 27. "Needs your attention" step, date rule, renames, finished managers, Gmail guide

**Asked for (your answers, 13 Dec):**
- Show managers with only finished candidates.
- Decision 35 is fine.
- A reason for 18b; skip 18c.
- Drop the Assessment Completed wording for now.
- Put "Needs a human check" in the fix window with a next step.
- Let the window fix future and old dates, but not unknown statuses.
- Rename the sidebar items.
- N7: the current behaviour is correct.
- N11: the office manager sees the check-the-date cases.
- N4/N5: do the suggested fix.
- Give Gmail an on-screen guide.

The agent asked clarifying questions in two rounds first.

What changed:
- **Date rule (decision 36, QA N4/N5/N11):**
  - The majority decides whether slash dates are day-first; dates with a time count.
  - A UK file with one US-style typo now works (N5), and UK dates with times are read correctly (N4).
  - When a file has dates written both ways, the odd ones out and every date that could be read either way are not guessed. They go to "Needs your attention" with the possible readings, and stay out of the managers' emails until you pick one. The manager's email says "date being confirmed".
- **Step 8, "Needs your attention" (decision 37):** everyone still unjudged that steps 1–7 don't cover, with what's wrong and a next step for you.
  - Future and old dates get a date box. Old ones also get "Date is correct", after which they're judged normally.
  - Either-way dates get one-click readings, plus "Use the file's usual reading for all".
  - Unknown statuses and damaged rows get a next step only.
  - The report page's section shows the same next step.
  - Damaged rows are no longer offered in steps 3 and 4, where typing a value couldn't help.
  - Send emails is now step 9.
- **Renames (decision 38):** "Needs a human check" → **Needs your attention**; "No hiring manager" → **No managers assigned**. This covers the menu, the headings, the summary boxes and the notes.
- **Managers with only finished candidates (decision 34):**
  - Still no email, but a grey "no email needed" card lists their candidates under "Emails to send", and they're in the menu, marked "–".
  - In the Send emails step they appear in the row of names, marked "–", with their list and no Send button. The "All done" table says "No email needed".
- **Gmail / Outlook on the web guide (decision 39):**
  - The compose window opens on the left of the screen, and the four steps show on the right with small pictures.
  - The PDF is now attached with the paperclip from Downloads (its name is shown), so everything happens in the Gmail window.
  - "Copy the email again", "Show Gmail again" and "Don't show these steps again" are included.
- **Recorded:** decision 40 (N7 stays as it is) and the dropped Assessment Completed wording. The 18b reason is in [docs/DECISION-LOG.md](docs/DECISION-LOG.md), with 18c marked skipped.

**Checked:**
- **Tests:** 72 pass. The new [tests/attention.test.js](tests/attention.test.js) has 8 tests: N4, N5, tie and typo rules, N11 kept out of the email, picking a date, "date is correct", finished-only managers, and the renamed notes.
- **QA's scripts:**
  - attack script: 34 of 42 pass, up from 32. D-01 and D-02 (N5, N4) now pass. D-04 still fails, as before: a US file with mostly first-week dates plus 3 UK dates flips to day-first.
  - acceptance runner: 40 of 45 pass, up from 39 (E-06 now passes).
  - probes: 81 of 82 (CS-09 is outdated by decision 19). Round 2 probes: 82 of 82.
  - No test that passed before fails now.
- **Chrome,** with the new test file [tests/fixtures/attention.csv](tests/fixtures/attention.csv):
  - Step 8 lists 6 candidates.
  - Picking readings, typing a date and "usual reading for all" fill the right boxes.
  - Saving moves them into the lists, and a picked date over a year old is reported "still to check".
  - Lisa Park shows as "no email needed" in step 9, on the page and in the menu.
  - Send with Gmail opens a left-hand window named "stuckCompose" and shows the guide.
  - No errors.
- **Evidence:** `needs-attention-step.png`, `gmail-guide.png`, `finished-manager-card.png`

**Not checked:** how the left-hand Gmail window and the guide line up on a real screen. Headless Chrome reports a small screen; please try it once.

## 28. Fix unknown statuses and damaged rows in the tool

**Asked for:** an unknown status like "Assessment completedd" should be fixable right there, or kept as intended. A name with a line break (typed on two lines in the spreadsheet) should not mean fixing the file, fixing it in Discovered or uploading again. The agent asked clarifying questions first.

**My answers** (decisions 41–43):
- Unknown status: offer "change it to a known status" and "add it as a new status".
- Remember corrected spellings.
- Fix line breaks automatically.
- For other damaged rows, let me edit the row's values.

What changed:
- **Line breaks** (decision 41): a name, status or date typed on two lines is read as one line ("Row With Line Break") when the row is otherwise sound, with a note on the page. A row that is short of values is still treated as a stray quote. QA's test for this case was updated to match.
- **Unknown status** (decision 42): in step 8, the row offers **Did you mean Assessment Completed?** (the closest known status), a list of all statuses, or **Keep "On Hold" as a new status** with a day limit and a next step. Both choices are saved in ⚙ Settings (Remembered spellings, and the status table marked "added by you") and can be removed there. The candidate's reason now reads "the tool has no rule for it (a typo, or a status it doesn't know yet)".
- **Damaged rows** (decision 43): **Edit this row** opens boxes for name, email, job, hiring manager, status, status date and score. The tool's best guess is filled in; for example, the manager "Dana" + "Wu" split by a comma becomes "Dana, Wu" in the manager box. Saving judges the row normally. This report only, with undo under "Details you filled in", and listed in the summary as "rows corrected". Rows run together by a stray quote mark are not editable, because the lines they swallowed would stay hidden.

**Checked:**
- **Tests:** 76 pass. There are 4 new tests in [tests/attention.test.js](tests/attention.test.js): a remembered spelling, a new status with its own limit (and no "went backwards"), a line break in a name, and the best guess plus a corrected row (an edit to a line that isn't damaged is ignored).
- **QA's scripts:** same results as in §27. Nothing that passed before fails now.
- **Chrome,** with [tests/fixtures/attention.csv](tests/fixtures/attention.csv), now including the line-break name and "Assessment completedd":
  - "Did you mean Assessment Completed?" sets the choice.
  - "On Hold" kept as a new status (5 days, with a next step).
  - Gus Tan's row corrected to manager "Dana Wu".
  - After saving, all three are judged normally. The summary, "Details you filled in" and Settings show each change. The line-break name is judged normally from the start. No errors.
- **Evidence:** `fix-status-and-row.png`

## 29. Paste keys for Windows and Mac

**Asked for:** the guide looks good, but Ctrl+V doesn't apply to Mac users. Make it clear for everyone, since we don't know what computer the user has.

What changed:
- Step 2 of the Gmail / Outlook on the web guide is now **Paste the email**. The picture shows both **Ctrl + V** and **⌘ + V**, and the text reads: "Windows: press Ctrl and V together. Mac: press ⌘ Command and V together. Or right-click in the message and choose Paste."
- The guide no longer tries to detect the computer: both keys are always shown.
- The same wording replaces "Ctrl+V" and "Ctrl+C" everywhere else: the reminder on the send screen, the "Send with…" menu, the copy messages and the README.

**Checked:** in Chrome, the guide shows both key pairs, fitting inside the picture (`evidence/gmail-guide.png` updated). No errors; 76 tests pass.

## 30. Going back to "Needs your attention" keeps your answers

**Asked for:** after answering step 8 and moving on, going back showed every row as "Check this candidate in Discovered", with no "What is wrong" and no way to change the answers.

**Why it happened:** step 8 built each row from the candidate's current state. Once a candidate was fixed it was no longer in "Needs your attention", so the screen no longer knew what had been wrong or what was answered. The other steps didn't have this problem, because they build their rows from the saved answers.

What changed:
- Step 8 remembers each row's original problem: the reason, the possible dates, the status as typed, and the damaged row's best guess.
- Going back shows the same screen. Fixed rows are tinted green and marked **fixed ✓**, "What is wrong" says "Was: …", and the controls hold your answers: the date, the chosen status or new-status details, or the corrected row values, open.
- You can change any answer. Clearing one undoes it:
  - a blank date removes the typed date;
  - "leave for now" removes the remembered spelling or new status from Settings;
  - "Cancel edit" on a corrected row goes back to the file's values.
- A corrected row whose name or email changed is still found, by its line number.
- If a fix brings up something new, the step chips show it. For example, a status changed to Assessment Completed with no score now appears under "5. Missing scores".

**Checked in Chrome** (with `tests/fixtures/attention.csv`):
- Answer 5 rows and save, then go back: the 5 rows are marked fixed with their answers.
- Change Ben's date to the other reading, set Zoe's status to "leave for now", cancel Gus's edit, and save. Ben's date changes; Zoe and Gus are back in "Needs your attention"; the spelling is removed from Settings and the "On Hold" new status is kept.
- Going back again shows the new state. No errors; 76 tests pass.
- Evidence: `needs-attention-back.png`

## 31. Summary: hiring manager column and per-manager count

**Asked for:** add each candidate's hiring manager to the "What you changed" table, to count how many rows were removed per manager. The user's file had 42 rows under Dana Wu but 35 candidates in her email. Product owner's answers, 13 Dec: column plus a per-manager count; the manager column shows the manager **as written in the file**.

What changed:
- **Each hiring manager: from the file to the email.** A new table in the summary, one line per manager. It shows rows in the file, then removed by you, combined (extra rows for the same person and job), moved (to or from another manager), finished, being checked, on track and stuck. Each line adds up: in the file − removed − combined ± moved = finished + being checked + on track + stuck. "Stuck" is the number in the email's follow-up list.
  - Rows with no manager have their own line, "No manager in the file".
  - A "manager" read from a damaged row (shifted columns, e.g. a job title) is marked "(damaged row)".
- **Hiring manager (in the file)** column in "What you changed":
  - a manager added in step 6 for one candidate shows "(added by you)"; one from a rule for the whole job (step 6 or Settings) shows "(your rule for Electrician)";
  - a corrected row shows "(corrected by you)";
  - a candidate who ended up under someone else shows "file name → new name".
- **Show rows for [manager]** filters the table. Clicking a name in the count table does the same.
- **Rows combined by the tool** is a new group in the table. It lists rows merged automatically (exact copies, older statuses), so every "Combined" count can be traced to a line. "Clashing details" rows now also say which lines were combined into the one used.
- `Core.managerBreakdown(result)` (in [src/core.js](src/core.js)) does the counting; each row keeps the manager written in the file (`fileManager`) even after a correction.

**Checked:**
- In Chrome, with `tests/fixtures/messy.csv` and `qa-mix.csv`: the table, the filter (Dana Wu → 7 rows; no manager → 4) and the step headings hide when empty. No errors.
- Every line adds up for every test and QA file (and the 12,000-row file), and the row totals equal the candidate rows read.
- **Tests:** 77 pass. The new test in [tests/attention.test.js](tests/attention.test.js) covers the sums, "stuck" matching the email, a removed row counted under its file manager, and a manager added by you counted as moved.
- Evidence: `summary-per-manager.png`

**Fix, same afternoon (found by the user):** a manager who isn't in the file at all, but got candidates through a job rule (e.g. Mike Ross for Electrician), was wrongly labelled "(damaged row)", because 0 damaged rows out of 0 rows counted as "all damaged". The label now needs at least one row in the file. The wording "(from Settings)" was also changed to "(your rule for <job>)", since such a rule is usually set in step 6, not in Settings.

## 32. Dates that can only be one date are read, not held

**Asked for:** "27/11/2026 is already obvious that it is Nov 27 2026, why is it still in Needs your attention?" (Drew Stone, line 8 of the user's file).

**Why it happened:** decision 36 held back every date written the opposite way from most of the file, in case it was a typo. But 27/11/2026 has no other reading, since there is no month 27.

What changed (decision 45):
- In a file that writes dates both ways, a date that only works one way is read that way: `27/11/2026` → 27 Nov 2026, and `11/23/2026` in a day-first file → 23 Nov 2026. The candidate gets a note: *Status date "27/11/2026" read as 27 Nov 2026: it is written day-first, unlike most of this file, but that is the only date it can be.*
- Dates that could be read either way (such as `05/11/2026`) are still held in "Needs your attention" for you to pick, and stay out of the emails until then.
- The file note at the top says the same.

**Tests updated** to the new rule (they expected the date to be held):
- N5 in [tests/attention.test.js](tests/attention.test.js);
- "messy file: problems go to review" in [tests/core.test.js](tests/core.test.js) (Di Evans, 25/11/2026);
- DT-22 in [tests/qa-regressions.test.js](tests/qa-regressions.test.js), a QA-written test, with a comment pointing to decision 45.

**Checked:**
- In Chrome with `tests/fixtures/attention.csv`: Cara Hill (25/11/2026) is no longer in step 8, and her note shows on the page. Ben Ray (05/11/2026) is still there. No errors.
- 77 tests pass.
- QA scripts: `qa/qa-probes.js` 81/82, `qa-probes-r2.js` 82/82, `attack.js` 34/42 and acceptance 40/45, the same results as before this change.

## 33. Send screen: "From the file to this email" for each manager

**Asked for:** on each manager's Send screen, that manager's summary, to check the email preview against the raw file (e.g. 42 rows for Dana Wu in the file, 35 in the email: where did the 7 go?). Product owner's answers, 13 Dec: counts plus who is missing; below the preview, folded; row numbers as in the spreadsheet.

What changed (decision 46):
- Below the email preview there is a folded box, **From the file to this email**, with one line such as *42 rows in the file − 2 combined − 6 finished = 34 stuck in this email*.
- Opening it lists every row of that manager that is **not** in the stuck list, sorted by row, with the reason:
  - removed by you;
  - combined into row N (same person and job), with what that row said;
  - moved to another manager, or no manager now (damaged row);
  - finished (the status), so no line in the email;
  - being checked, with the reason, named at the end of the email;
  - on track, listed under "On track";
  - **added** to this manager: from no manager in the file, by your step 6 choice or your rule for the job, and where it ended up.
- **Row numbers are spreadsheet row numbers** (the heading is row 1). The rest of the tool counts lines in the file, which is one more after a value written over two lines; where the two differ, both are shown.
- Managers who get no email (all finished) have the same box.
- `Core.managerBreakdown` now also returns each manager's rows (`items`), and each row keeps its spreadsheet row number (`row`).

**Checked:**
- In Chrome, with `tests/fixtures/messy.csv` and `attention.csv`, every manager's line adds up to the stuck count in their email. Zoe Hill shows "13 / line 14" after the name written over two lines. No errors.
- **Tests:** 78 pass. The new test covers the reasons, the row-versus-line numbers, a manager added by you and "combined into row 2".
- Evidence: `send-step-per-manager.png`

## 34. Review of the product owner's messy file: details, dates, capitals

**Asked for:** the product owner shared a messy 100-row file ("Messy DATA - Sheet1.csv") and asked which parts the tool cannot handle. The review found six gaps and one question about dates. Product owner's answers, 13 Dec:
1. Candidates with no email address → "Needs your attention" (Bea Lake was in Dana Wu's email twice, with two different statuses).
2. A row with no name → "Needs your attention" (it went into Mike Torres's email as "(no name)").
3. Scores below 0 or above 100 → flagged for a check (101 went into the email).
4. Broken email addresses (`not-an-email`) → "Needs your attention".
5. "chris morgan" / "Chris Morgan" → use the capitalised spelling (the email said "Hi chris,").
6. "plumber" / "Plumber" → use the capitalised spelling.
7. Dates that could be read either way should follow what the file shows (follow the majority).
For 1–4: type the value in step 8, or "Keep as is"; a nameless row can also be removed.

What changed:
- **Decision 48:** these candidates are held out of the emails and listed in step 8 with a box per problem (Email, Name or Score), plus **Keep as is** and, for a missing name, **Remove this row**.
  - Typed values are applied to the row before rows are grouped. So typing the same email for both Bea Lake rows makes one candidate, using the latest row (Offer Sent, 26 Nov).
  - A typed email is checked to look like one, and a typed score must be 0–100.
  - The summary lists them under "details typed in"; the page lists them under "Details you filled in", with undo. Going back keeps the answers.
  - The email's "Also checking" line says "name missing", "email missing or wrong" or "score to check".
  - Finished candidates are not checked.
- **Decision 49:** the properly capitalised spelling of a manager, job or name wins ("Chris Morgan", "Plumber", "Noah Reed").
- **Decision 47:** dates that could be read either way follow the file's majority.
  - In this file (about 25 month-first dates to 3 day-first), 11/5/2026, 11/12/2026 and 12/01/2026 are now read as 5 Nov, 12 Nov and 1 Dec, each with a note, instead of waiting in step 8.
  - The tool asks only when there is no majority: a tie, only 1–2 day-first dates, or no date at all that shows the format. In that case the file note says so.
  - A date that can only be one date (27/11/2026) is always read.

**Checked:**
- In Chrome with the product owner's file:
  - step 8 lists the nameless row, Cole Lake (broken email), Max Bell (101) and both Bea Lake rows, next to Zoe Hill, Liam Moss and Juno West;
  - a score of 150 is refused;
  - after saving, Bea Lake is one candidate, the nameless row is removed, Cole Lake is kept and Max Bell's score is 85;
  - Back shows the saved answers. No errors.
- The per-manager count adds up on every test and QA file, the 12,000-row file and the product owner's file.
- **Tests:** 81 pass. New tests cover the detail checks and typed values, the capitals and the majority date rule; two date tests were rewritten for decision 47.
- **QA scripts:** `qa-probes.js` 81/82 and `qa-probes-r2.js` 82/82 are unchanged; `attack.js` is unchanged at 34/42. **Acceptance went from 40/45 to 38/45.** R-03 and R-04 use files where every slash date falls on days 1–12, so no date shows the format, and decision 47 now asks about those dates instead of reading them month-first. This follows the product owner's choice; flagged to them.
- Evidence: `needs-attention-details.png`

## 35. QA fixes: typed details keep earlier answers; Back; fill-all dates

**Asked for:** fix three issues the QA agent found in §34.

1. **(High) Typing an email or name in step 8 threw away earlier answers** for that candidate: a step 4 date, a step 5 score or "Retake needed", and a step 6 manager unless "remember for this job" was ticked. With a retake, the manager's email showed the wrong next step.
   - **Cause:** a candidate's identity is built from its email, job and name, and answers from the other steps are saved against that identity. A typed email or name gave the candidate a new identity, so those answers no longer matched.
   - **Fix:** the candidate keeps the identity the file gave it (`keyEmail` / `keyName` in `appKey`, [src/core.js](src/core.js)). The typed values are still used for everything else, including joining two rows given the same email.
2. **(Medium) Back in step 8 didn't fully undo:**
   - The two Bea Lake rows given the same email showed as one row, and clearing it removed only one typed email. Now that row's answer covers every line of the candidate that has a typed value, so clearing it clears both and the two rows come back.
   - A removed nameless row disappeared from step 8. It now stays listed, marked **removed**: untick "Remove this row" and save to put it back.
3. **(Medium) "Use the file's usual reading for all" always filled in month-first,** even in a file with two day-first dates and one month-first. Since decision 47, either-way dates only wait for you when the file has **no** usual reading. So the button is replaced by **Fill all blank dates: month-first (US) / day-first (UK)**: check one in Discovered, then fill the rest the same way.

**Checked:**
- **Tests:** 82 pass. The new test: a "Retake needed", a typed date and an assigned manager all survive a typed email and name.
- In Chrome, with the product owner's file:
  - Bea Lake given an email, saved, Back: one row covering lines 81 and 82. Cleared and saved: two rows again.
  - The nameless row removed, saved, Back: still listed, "removed". Unticked and saved: back in the list.
  - Small file, "Retake needed" in step 5 and then an email typed in step 8: the email still says "Arrange a retake".
  - A file with no majority: the two buttons fill 5 Nov / 6 Nov (day-first) or 11 May / 11 Jun (month-first).
  - No errors.
- **QA scripts:** unchanged (81/82, 82/82, 34/42, 38/45). The per-manager count still adds up on every file.

## 36. QA round 4: answers when rows join, and the remaining round 4 checks

**Asked for:** fix what QA found after §35 (`qa/round4/after-fixes/SUMMARY.md`), so the QA checks pass. Typing the same email on two rows joins them into one candidate, and then:
1. an answer on the second row was lost (a retake);
2. a date typed for one row ended up on the other row, putting a wrong number of days in the manager's email;
3. a manager picked for the row that already had the email disappeared.

**Fix (decision 51, [src/core.js](src/core.js)):**
- Every row remembers the identity it had in the file (`origKey`). A candidate made of several rows looks up the answers for each of them (`memberKeys`).
- A typed status or date is put on the row it was typed for, and only where that row has the gap, before the tool decides which row is current. Bea Lake's Interview Requested row gets 15 Nov; Offer Sent keeps 26 Nov, so it is 5 days, on track.
- A score, "Retake needed" or "Date is correct" applies when its row is the one used. Otherwise a note says *"Your score 55 for line 2 is not used: line 3 is the current row for this candidate"*.
- A manager picked for any of the rows applies. Two different picks go to "Needs your attention" as a clash.

**The other open round 4 checks, fixed at the same time:**
- **AT-11:** scores written "101%" or "1,000" are held like 101 ("85%" is fine).
- **AT-12:** "mailto:bea@x.com" counts as a broken email.
- **AT-19 (QA N6):** a row with one value left out in the middle (e.g. no manager, so the status lands in the manager column) is now flagged as damaged, and "Edit this row" offers a best guess. A row that only lacks its last value is not affected.
- **CAP-02:** one spelling per job across the whole file ("Plumber" for everyone).
- **DR-07:** a date waiting because the file has no majority now says *"…this file does not show which way it writes dates"*, matching the file note.
- **DR-09e:** dates written "25/11/2026, 14:00" count when the tool works out which way the file writes dates.
- **R4-13 / P-04:** saving step 7 with blank boxes no longer adds every manager to Settings with no address.

**Checked** (QA's scripts were run on a copy of the project, so QA's own outputs in `qa/round4/` are untouched):
- `qa/round4/after-fixes/merge-keys.js`: 8/8 plus MK-06b pass (was 3/8 and a fail).
- `r4-core.js`: 43 pass, 0 fail, 9 info (was 37/6/9).
- `browser/r4-ui.js`: 29 pass, 2 fail, 5 info (was 26/5/5). F-05 and G-01 now pass, as does P-04.
  - **Q-04** expects two Bea Lake rows on Back; QA's summary marks it out of date (one row covers both lines, and F-02/F-03 show it undoes correctly).
  - **R-01** looks for the name under "No managers assigned". That section also lists candidates whose manager you picked, so you can change it. The strict version, W-02, passes, and a Chrome check confirms Bea Lake is in Dana Wu's email with 20 Nov.
- Earlier QA scripts: probes 81/82, round 2 probes 82/82, acceptance 38/45 (unchanged). `attack.js` went from 34 to 35/42: R-04, the shifted short row, now passes.
- **Tests:** 84 pass. New tests cover the join cases above and the round 4 checks.

## 37. New first step: Missing emails & names

**Asked for:** the product owner asked why Bea Lake kept causing problems. The answer: the export has no email for her, and the email is how the tool recognises a person. Her two rows stay separate candidates until an email is typed, so answers given before that belong to two candidates and have to be sorted out when they join. The product owner chose the developer's recommendation: a new first step for missing emails and names, so rows join before any other answer is given.

What changed (decision 52):
- **Step 1, "Missing emails & names":** candidates with no email address, an email that is not one, or no name. Each row has a box to type the email or name, **Keep as is** and, for a missing name, **Remove this row**.
  - Going back shows the same rows marked fixed ✓, with the answers.
  - Two rows that became one candidate show as one row, and one answer covers both.
  - A removed row stays listed so it can be put back.
- If rows joined by a typed email disagree (Bea Lake: Interview Requested with no date, and Offer Sent on 26 Nov), they appear in step 2, Clashing details, like any other candidate.
- **"Needs your attention"** (now step 9) keeps only the score check (below 0 or above 100) among these. "Keep as is" now covers only what its screen asks about, so keeping a score doesn't undo an email typed in step 1 (`keepId` / `keepScore` in [src/core.js](src/core.js)).
- **Step numbers** in the tool's messages ("Pick the correct row in Fix missing details, step 2 (Clashing details)", "Add it in step 8") now follow the step order automatically. The page text no longer names a step number.
- **Summary:** email and name answers are listed under step 1; score answers under step 9.
- Decision 51's handling of answers when rows join stays as a safety net, for emails typed after answering other steps.

**Checked:**
- In Chrome, with the product owner's file:
  - the window opens at step 1, listing the nameless row, Cole Lake and both Bea Lake rows;
  - the steps are numbered 1 to 10;
  - after answering, the summary lists the answers under the right steps, and Back shows them all.
- In Chrome, with QA's G and R cases in both orders:
  - **emails first:** Bea Lake's rows go to Clashing details, and picking Offer Sent gives 26 Nov, on track;
  - **emails typed after the other steps:** the same result, and Sam Roe keeps his date and manager.
  - No errors.
- **Tests:** 84 pass.
- **QA scripts:** `r4-core` 43/0/9 and `merge-keys` 8/8 + MK-06b are unchanged. QA's Chrome suite (`r4-ui.js`) types emails in "Needs your attention", where they used to be, so its scenarios F, G, Q, R, W and X stop at that point and need updating for step 1. The page itself had no errors (Z-01 passes).
- Evidence: `fix-step1-details.png`

## 38. Online: public GitHub repository and GitHub Pages

**Asked for:** put the project online. Product owner's answers, 13–14 Dec:
- **Hosting:** a public repository with GitHub Pages.
- **Personal email:** hidden, with the logs kept online and the email blanked out.
- **Name:** commits show the product owner's GitHub name.
- **History:** the 12 commits kept, but cleaned.

What was done:
- **Source:** <https://github.com/Edison0987/CandidateTracker>.
- **Live tool:** <https://edison0987.github.io/CandidateTracker/>, the same static page served by GitHub Pages from the `main` branch. The CSV is still read only inside the browser.
- **History rewritten before the first upload:**
  - every commit's author and committer is the GitHub account, with GitHub's private noreply address;
  - the product owner's email is replaced with `[email hidden]` in every version of the logs (see `logs/README.md`);
  - a search of every file in every commit, and of every commit message, finds no trace of the address;
  - a backup of the old history is kept off-line, outside the repository.
- **Only the `main` branch was uploaded.**
- **The submission zip** is now built from the same cleaned history, so it has the blanked logs too.

**Checked:**
- The live page, its three scripts and `data/sample.csv` load (HTTP 200), and a browser screenshot shows the upload screen.
- The live `index.html`, `core.js`, `export.js` and `app.js` are byte-for-byte the committed files that passed the 84 tests.

## 39. Send screen: rows grouped by reason

**Asked for:** in "From the file to this email", the combined and finished rows were mixed together, sorted by row number. Group them so each number in the count line can be checked at once.

**What changed:** the list is now grouped under headings in the same order as the count line: Removed by you, Combined, Moved to someone else, Added, Finished, Being checked, On track. Each heading shows its count and a short explanation (e.g. "Combined (2): extra rows for the same person and job"). Rows stay sorted by row number inside each group, and empty groups are not shown.

**Checked:** in Chrome with the product owner's file, Dana Wu's screen shows Combined (2), Finished (5) and Being checked (8), matching "42 rows − 2 combined − 5 finished − 8 being checked = 27 stuck". No errors; 84 tests pass. Evidence: `send-step-per-manager.png` (updated).

**Follow-up (asked for, 14 Dec):** "− 1 on track" had no group on Chris Morgan's screen. The candidate (Eli Kim) had no manager in the file and came to Chris Morgan through the rule for Electrician, so he counts twice in the line: once in "+ 15 added" and once in "− 1 on track". He was only listed under Added. A candidate added to a manager who is not stuck is now listed under **both** headings, so every number in the line has a group with the same count. Checked in Chrome for all three managers on the product owner's file (for example Chris Morgan: Added (15), Being checked (1)).

## 40. Send with: a choice that needs no email account

**Asked for:** on a browser where they were not signed in, every choice in "Send with…" asked the product owner to sign in to an email provider. Add a choice that needs no sign-in.

**What changed:** a fifth choice, last in the list: **No email account (save it)**. It opens no window. It saves the ready email file (the table as a picture, the PDF attached) and the PDF to the Downloads folder, and copies the email (greeting and table) so it can be pasted into any email the person is signed in to, on this computer or another. The manager is marked Sent ✓ "Saved to Downloads", with undo, and the Send screen says how to send it from there. With "Remember my choice" the button reads **Save email**. The dialog's intro adds "Not signed in to any of them? Pick the last one." Decision 53.

**Checked:** in headless Chrome on the sample file: the dialog lists the five choices; the new one downloads `Follow-up email - Dana Wu - 2026-12-14.eml` and `Follow-up list - Dana Wu - 2026-12-14.pdf`, opens no window and no one-time tip, copies the email (with clipboard permission granted; without it, the same "Could not copy automatically" message as the existing Copy email button), and marks Dana Wu "Sent ✓ Saved to Downloads". No errors; 84 tests pass.

**Follow-up (asked for, 14 Dec):** "where's the copy option?" The copy was hidden inside the save choice. They are now two choices at the end of the list: **No email account (save it)** saves the email file and the PDF only, and **Copy the email + PDF** copies the email and saves the PDF, with no window and nothing to sign in to. They are marked "Saved to Downloads" and "Copied", and the Send screen gives the matching steps. The intro says "Pick one of the last two". Checked in headless Chrome on the sample file: six choices; save downloads the .eml and the PDF; copy downloads the PDF and copies the email; no window or tip opens; no errors.

**Fix (reported 14 Dec):** "i clicked it and manually opened gmail but when I paste it nothing happens". Two causes: (1) the PDF download started before the copy, and the browser's download pop-up can take the focus that copying needs, so the browser refused the copy; (2) the backup way of copying used a hidden box outside the fix window, which the browser locks while the window is open, so the copy "succeeded" but put nothing on the clipboard, and the page still said "Email copied". Now the email is copied first and the PDF downloaded after it (also for Gmail and Outlook on the web), and the backup box is placed inside the open window. This applies to every copy button. **Checked** in headless Chrome with a real click: before, box outside the window, the clipboard still held the old text; after, Send (Copy the email + PDF) in the fix window puts the email text and the table picture on the clipboard, even with the first way of copying refused. Gmail, Outlook and save flows rerun: no errors.

## 41. Fewer steps: 10 down to 3, and the tool makes some guesses

**Asked for:** "lessen the 10 steps in the window … let the tool do more assumptions". I chose which guesses the tool may make and how the screens are combined ([decision 54](decisions.md)).

**What changed:**
- **The fix window has 3 steps plus the summary:** 1 **Please check**, 2 **Hiring managers**, 3 **Send emails**. Steps with nobody on them are still skipped.
- **Please check** has one row per candidate the tool can't judge by itself. Everything to fix for that person is in their row, one item under the other, each with what is wrong and its box: missing or broken email and name, missing status, missing or unreadable date, dates that could be read two ways or are in the future or over a year old, unknown statuses, scores outside 0–100, damaged rows, and clashing rows the office chose to hold back. "Fill blank statuses", "Fill blank status dates", the month-first / day-first buttons, the search box and "Only show rows I can fix" work as before. If an answer brings up something new (for example, a typed email joins two rows), the screen shows again with a note, and saving again moves on.
- **Hiring managers** has the candidates with no manager (grouped by job, with "Set all to" and "remember"), then every manager's email address, on one screen. The Send screen's "Add it in step 2 (Hiring managers)" opens it.
- **The tool's own guesses:**
  - **Clashing rows:** the furthest-along status is used (Tara Reyes: Offer Sent, not New candidate). The manager's email says "2 records found that disagree; using the furthest step, Offer Sent (24 Nov 2026). Please check". This note is now also shown for on-track candidates, in the text, the table, the picture and the PDF.
  - **Status typos:** a status one or two letters off a known one is read as that status, with a note ("Assessment completedd" → Assessment Completed). It is strict on purpose: "Fired", "Selected" and "On Hold" are still asked about.
  - **No score:** Assessment Completed with no score is judged as usual; the email already said "No score on file".
- **The summary** has a new section, **What the tool assumed for you**, listing every guess with **Change** (Clashing details: pick a row, let the tool decide, or **Hold back until I check**), **Undo** (the typo is asked about on Please check) or **Add a score** (Missing scores). A line under it opens Multiple applications ("Review or delete rows"). These extra screens return to the summary when saved.
- On the page, a candidate whose clashing rows were guessed is marked "tool used 1 of 2 rows (furthest step)".

**Not changed:** the guesses are only made in the tool. `Core.analyze` makes them only with the new `guess: true` option, so the earlier tests (and QA's scripts that call the core directly) still check the old behaviour. Missing emails and names, dates with no majority reading, old dates and a manager from other rows of the same job are still asked about, as I chose.

**Checked:**
- 89 tests pass: the 84 before, plus 5 new ones in `tests/guesses.test.js` (furthest step, "hold", a picked row still wins, same-date clash with Rejected, typos that are and are not corrected, Undo, and the note for an on-track candidate in the text, table and picture/PDF model).
- In headless Chrome with `data/sample.csv`: Please check (5 dates), Hiring managers, summary listing Rosa Lopez and Tara Reyes (furthest step) and 2 missing scores. Before this change the same file took 9 screens. "Change" opens Clashing details with the tool's guess marked; "Hold back" moves the candidate onto Please check.
- In headless Chrome with my messy 100-row file: Please check lists 18 candidates in one table (before: steps 1, 3, 4, 8 and 9). Undo on "Assessment completedd" opens Please check with "Did you mean Assessment Completed?"; Add a score returns to the summary; Back works between the two screens; the Send screen opens. No errors in the page.
- QA's browser scripts (`qa/round2`, `qa/round3`, `qa/round4`) were written for the 10-step window and will need updating by the QA agent.

## 42. Guided tour

**Asked for:** "I want the user to not need to read a README … something like an interactive tour or guide within the tool": it should start by itself on the first visit, darken the page and highlight the element, use short non-technical words, cover uploading, reviewing results and sending, have Next, Back and Skip, remember completion in localStorage, be restartable from the menu, and have 3 to 5 steps. I answered the agent's questions ([decision 55](decisions.md)).

**What changed:**
- **5 steps:** 1 Upload your weekly export → the drop area; 2 Fill in what's missing → "Fix missing details" in the menu; 3 Check the date and the results → the report date bar; 4 Send the emails → "Send them one by one" (or the "Fill them in now" box when the lists aren't made yet, with words to match); 5 Need this again? → "Take the tour" in the menu.
- **Two parts.** On the first visit there is no file, so step 1 says how to get the export and ends with **Got it**. The tour then waits. After the first upload (once the upload log is closed) it carries on at step 2. Its **Open it** button opens the Fix missing details window, and the tour carries on at step 3 when the window closes (finished or "Finish later"). The tour does not point at anything inside the window, which explains its own screens.
- **Look and controls:** the page around the item is darkened (four dark panels, so the highlighted item can still be clicked, for example "Choose file…"), the item has a blue ring, and a small card shows "Step N of 5", a title, one or two sentences, **Skip tour**, **← Back** and **Next →** (**Finish** on the last step). Esc skips. The page jumps to each item instead of gliding, so the ring and card are in place at once.
- **Remembered:** Finish or Skip stores `stuckCandidates.tourDone` in this browser; the tour doesn't start by itself again. **Take the tour** is the first item in the menu and starts it again (with a file loaded, every step points at the real page).
- **Narrow screens:** the menu opens for the two menu steps and closes after. On a wide screen with the menu hidden, it is shown for those steps without changing the saved choice.

**Checked** (headless Chrome, fresh browser profile each time; no errors in the page):
- First visit: step 1 starts by itself around the drop area; Got it hides it; uploading `data/sample.csv` and closing the log brings step 2 around "Fix missing details" with **Open it**; that opens the window; Finish later brings step 3 (date bar), then step 4 (the "Fill them in now" box, as the lists weren't made), Back, step 5 (Take the tour), Finish. The stored flag is set; after a reload the tour does not start; Take the tour starts it at step 1; Esc closes it.
- At 420 px wide: step 1 and the card fit; step 2 opens the menu and rings "Fix missing details"; after "Skip everything left and go to the emails" and closing the window, step 4 rings "Send them one by one"; step 5 opens the menu; Finish closes it.
- 89 tests pass (the tour is page-only; `core.js` and `export.js` are unchanged by it).
- QA's browser scripts start with a fresh browser, so the tour now appears over the page on their first load. Their clicks still work (they click elements directly), but screenshots will show it. Setting `localStorage['stuckCandidates.tourDone'] = '1'` before loading the page turns it off.

## 43. Less on the screen; the tour moves into the window

**Asked for:** "remove everything in the sidebar except settings" and "remove everything in the home page … except the drop the CSV export section and the date setting". I answered the agent's questions: everything goes through the window; the tour link at the top right; hide the sections rather than delete them; the tour should focus on the window ([decision 56](decisions.md)).

**What changed:**
- **Page:** only the upload area and the report date (with its "check the date" warning) are shown. The results sections are hidden with one CSS rule; their code still runs, because the window's summary and Send screens reuse parts of it. A file that cannot be read still shows its message.
- **Menu:** only ⚙ Settings. The Settings page's button is now "← Back".
- **The window opens after every upload** that can be read, even when nothing is missing (it then opens at the summary).
- **Continue with [file] →** under the upload area, after an upload: reopens the window where it was left. Without it, closing the window would have meant uploading again and losing the answers.
- **Wording:** messages that pointed to hidden parts of the page ("on the page under Emails to send", "Details you filled in", "in the menu"…) now point to the window's screens, to ← Back, or to Continue.
- **Tour:** "Take the tour" is at the top right. Step 1 is the upload area. Steps 2–5 are tips inside the window, each shown the first time its screen opens: **Please check** (the table), **Hiring managers**, **Check what the tool decided** (the summary's "What the tool assumed for you", or its result boxes), **Send the emails** (the Send button; **Finish** ends the tour). The tip is placed inside the window so it can sit above it. **Back** takes the window back a screen and shows that screen's tip (from Please check, back to step 1). **Esc** ends the tour and leaves the window open. Restarting the tour with a file loaded opens the window at its first screen, with the answers kept.

**Checked** (headless Chrome, fresh profile; no errors in the page):
- First visit: step 1 around the upload area; Got it; uploading `data/sample.csv` and closing the log opens the window at Please check with tip 2 around the table; saving shows tip 3 (Hiring managers); Back returns to Please check with tip 2; tip 4 on the summary; "Next: send the emails" shows tip 5 around Send email…; Esc ends the tour (stored as done) and the window stays open.
- Finish later shows the page with just the upload area, "Continue with sample.csv →" and the report date; Continue reopens the window at the Send screen; "Take the tour" at the top right restarts at step 1, and Next opens the window at Please check with tip 2.
- 89 tests pass (page and tour only; `core.js` and `export.js` unchanged).

## 44. Report date inside the window

**Asked for:** "can you add the reporting date in the Fix details Window flow? … when i already upload the file I dont have an option to change the reporting date within the flow" ([decision 57](decisions.md)).

**What changed:**
- **A report date bar on every screen of the window:** the date, **Change**, **Use today** (hidden when it already is today), and the "Check the date" warning for old exports. The date bar on the page stays; the two always match.
- **Changing it recounts at once:** the lists, the summary numbers, the managers' "stuck" counts and the email previews. The Send screen stays on the same manager.
- **Typed answers are kept:** if something on Please check is typed but not saved, the screen is left as it is and a line says how many more candidates the new date brings up. On the other screens the line has a "Show them" link.
- Enter in the date box does not save the screen, and a half-typed year (0202) is ignored.

**Found while testing and fixed:** picking a wrong date and then correcting it left the candidates it had brought up on Please check, marked "fixed ✓". They now leave the list; answered ones stay.

**Checked** (headless Chrome; `data/sample.csv` and the messy 100-row file; no errors in the page): the date changed on Please check (with and without a typed answer), Hiring managers, the summary and Send; Use today; Show them; Enter in the date box; the whole tour again. 89 tests pass (page only; `core.js` and `export.js` unchanged, and no automated test covers the window itself).

## 45. The guide shows every time the page opens

**Asked for:** "can we make the interactive guide appear all the time even if it is not the first time?" I answered the agent's questions: every time the page opens; the same look as now; Skip lasts until the next time; an off switch in Settings ([decision 58](decisions.md)).

**What changed:**
- The tour starts on every page open or reload. Finishing or skipping it no longer stops it for good; a short message says it shows again next time and where to switch it off.
- **⚙ Settings → Guide → "Show the guide every time the page opens"**, on by default. Switching it off also ends a tour that is waiting for an upload.
- The browser now stores `stuckCandidates.tourOff` ("1" = off). The old `stuckCandidates.tourDone` is no longer read, so browser test scripts must use the new one to keep the tour away.

**Checked** (headless Chrome; no errors in the page): a browser that had finished the old tour sees it again; skip, then upload (no tips), then reload (starts again); all five tips to Finish; a second file without a reload (no tips); switched off and reloaded (does not start), started by hand, switched on again. 89 tests pass (page only).

## 46. Guide step on the upload log (Review Data)

**Asked for:** "after I upload in this part there is no interactive guide. the guide should point to click on the review data. add some commentary to it as well that the system has finished loading the data and we should proceed to the next step" ([decision 59](decisions.md)).

**What changed:**
- A new step 2, **Your file is loaded**, points at **Review Data** once the upload log has finished. Its Next button does the same as Review Data.
- The tour is now 6 steps. With "Show this log every time I upload a file" switched off it stays 5, numbered 1 to 5.
- Back from Please check goes to the log, and Back from the log to step 1. A tour restarted with a file loaded shows the log again.
- **Fixed on the way:** after Back, going forward again did not show the tip of the screen you came from. It does now.

**Checked** (headless Chrome; no errors in the page): no tip while the file is read; the tip when the log finishes; Review Data and Next; Back and forward at each step; restart; Esc (the log stays open and Review Data still works); an empty file (no tip), then a good one; the log switched off. 89 tests pass (page only).

## 47. The guide points to the save button

**Asked for:** "I want the interactive guide to point to the save and continue section to let the user know they need to click it to proceed to the next step if they are done". I answered the agent's questions: right after "Got it"; a ring and a small note, no dark background; on Hiring managers too ([decision 60](decisions.md)).

**What changed:**
- After "Got it" on Please check and Hiring managers, the save button gets a ring and a note beside it: "Done? Click Save and continue to go to the next step." Nothing is blocked or covered.
- **The window's bottom bar stays in view** when a screen is longer than the window. Before, on a smaller screen, the save button could be out of sight below. Error messages sit just above the bar, so they stay in view too.

**Checked** (headless Chrome; no errors in the page): the note and ring on both screens; date boxes usable while it shows; a date after the report date (the error shows and the note stays); changing the report date; Back; Finish later and Continue; Skip and Finish (the note goes); a narrow 420px window; every guide path of section 46 again. 89 tests pass (page only).

## 48. The save pointer looks like the rest of the guide

**Asked for:** "the message looks like another button. re design it move it to other side and make it look like the regular interactive guide" ([decision 61](decisions.md)).

**What changed:**
- The blue note between Back and Save is gone. The guide's white card now stands to the right of the window, with an arrow to the save button: step number, "When you are done", one sentence, Skip tour and Got it.
- If the right side is too narrow for the card, the window moves left to make room (from about 1,150 pixels wide). On narrower screens the card goes above the button, where it can cover part of the list until Got it is clicked.
- Esc closes the card first, not the window.

**Checked** (headless Chrome; no errors in the page): both screens; 420, 1060, 1150, 1344 and 1900 pixels wide; typing dates while the card shows; a wrong date; Back; Finish later and Continue; Skip tour; Esc. 89 tests pass (page only).

## 49. The guide explains each section as you scroll

**Asked for:** "can you make it so that if i scroll down on a window and a new section comes up the interactive guide shows and explains that part". I answered the agent's questions: Please check, Hiring managers and the summary; a white card at the side with a ring on the section; shown by scrolling and by Next; the save card last ([decision 62](decisions.md)).

**What changed:**
- The card beside the window now explains each further section of those screens, outlined in blue, as it comes into view. Next scrolls to the next one. "There is more below" shows when the next section is out of view.
- A section that appears later (the address boxes of managers just chosen) gets its card too.
- On the summary the tour starts with the week's numbers at the top, and ends by pointing at "Next: send the emails".
- Esc closes the card and leaves the window open.

**Found while testing and fixed:** screens could open part-way down, at the place the last one was scrolled to; they now open at the top. A section jumped over with a quick scroll was skipped by Next; it is now offered before the last card.

**Checked** (headless Chrome; no errors in the page): the sample file, the messy 100 rows and the 30 rows without managers; windows of 420, 1150, 1344 and 1920 pixels; scrolling, Next, jumping to the end and back up, adding a new manager, tour Back, Skip, Esc; the checks of sections 44 to 46 again. 89 tests pass (page only; no automated test covers the tour).

## 50. Closing note and Start again

**Asked for:** "at the end of the process there should be a note saying that you are completed with the process and it can give the user the option to start again" ([decision 63](decisions.md)).

**What changed:**
- The last screen opens with a green note, "✓ You have completed the process", and a **Start again with a new file** button.
- If any email is not marked as sent, the note is amber, says how many are left, and the title is "Almost done" rather than "All done".
- **Start again** clears the file, the answers, the sent marks and a changed report date, and returns to the empty upload area. Managers, addresses, rules and other settings stay. It asks first when the file is not finished.
- "Finish later" is hidden on this screen (Close does the same).

**Checked** (headless Chrome; no errors in the page): no email sent, both sent, and a file with no managers; Yes and No on the question; the same file uploaded again after starting over (no answers or sent marks carried over). 89 tests pass (page only).

## 51. No status date means stuck

**Asked for:** "I want those candidates without a status date or was not given one by the office manager to be considered stuck and must be included in the email that will be sent to the hiring manager". I answered the agent's questions: show "No date on file"; list them last; unreadable, future and two-way dates count the same; update rules.md ([decision 64](decisions.md)).

**What changed:**
- **The rule** (`src/core.js`): an active candidate with no usable status date, and nothing else to check, is stuck, with no day count.
- **The email**, as text, table, picture and PDF: "No date on file" or "Check date: …", "unknown" for wait time and overdue, listed last, and the opening line says how many.
- **The window:** Please check says these candidates count as stuck until a date is filled in; the summary lists them under "What the tool assumed for you" with Add the date; the upload log says the same.
- **rules.md**, section 5: the one sentence about missing, invalid and future dates.

**Tests:** 16 tests expected the old rule and were updated to the new one; 7 new ones are in `tests/undated.test.js`. 96 tests pass.

**Checked** (headless Chrome; no errors in the page): the sample file (at 15 Dec: 40 stuck, 0 to check) and the messy 100 rows (75 stuck, 7 to check): the log, Please check, a date typed for one candidate (moved to on track), the summary, Add the date, each email and its picture, and an early report date.

## 52. Warning before sending: no hiring manager

**Asked for:** after asking who is left out of the emails when nothing is filled in, I chose the agent's suggestion: "a clear warning before sending, such as '10 stuck candidates have no hiring manager, so nobody will be told about them', with a link to fix it" ([decision 65](decisions.md)).

**What changed:**
- A red bar on the summary and the Send screens counts the stuck candidates with no hiring manager, with **Choose a hiring manager**. It shows even after "Skip everything left and go to the emails", which jumps over the summary.
- An email marked as sent asks to be sent again when candidates are added to it afterwards; the last screen shows "Send again: list changed".

**Checked** (headless Chrome; no errors in the page): the sample file (10 without a manager): skip to Send, send Dana Wu's email, follow the link, give the 10 to Dana Wu (the bar goes; her email goes from 19 to 29 stuck and asks to be sent again), send it again; the 30 rows without managers. 96 tests pass (page only).

## 53. The guide points out missing hiring managers

**Asked for:** "the interactive guide did not flag the 10 stuck candidates have no hiring manager. please add it" ([decision 66](decisions.md)).

**What changed:** on the summary, the guide's first card after the week's numbers outlines the red bar and explains it. The Send tip mentions the bar as well, for anyone who skips the summary. Both only when someone has no hiring manager.

**Checked** (headless Chrome; no errors in the page): the card, Next, the bar's button, giving the 10 a manager (the card does not come back), and skipping straight to Send. 96 tests pass (page only).

## 54. One folder for the PDFs

**Asked for:** "can you make it so that the PDF files are all stored in 1 folder inside the downloads folder? I want it to create its own folder and it will save it there". The agent found that a web page cannot create a folder in Downloads by itself (the browser turns "Stuck Candidates/x.pdf" into "Stuck Candidates_x.pdf"). I chose: pick a folder once; PDFs plus saved emails; replace a PDF with the same name ([decision 67](decisions.md)).

**What changed:**
- The first Send that saves a PDF asks for a folder, with the steps to create one. After that the PDFs go there without asking, and the same name is replaced, so no more (1), (2), (3).
- ⚙ Settings → Folder for the PDFs: shows the folder, changes it, or goes back to Downloads.
- If the browser wants permission again, the tool asks first and then carries on with the email.
- Messages, the note under Send and the Gmail/Outlook steps say where the PDF is.

**Checked** (headless Chrome; no errors in the page): choosing, cancelling, saving twice, Gmail, copy, a folder that cannot be written to, the folder forgotten, permission refused and then given, Use Downloads, Settings, a browser without this feature, Outlook desktop. On a web address the folder was remembered after a reload and the PDF in it was whole. **Not checked:** the browser's own folder window and its permission message, which an automatic test cannot click, and whether Chrome remembers the folder when the page is opened from disk (if not, the tool asks for it again). 96 tests pass (page only).

## 55. Who fills in what is missing

**Asked for:** "in the please check part all of the issues are combined and it may confuse the user … ask the user which issues the user will answer, which one will be automatically considered stuck … make everything easy for the user and let the tool do most of the heavy lifting". I answered the agent's questions: one short screen; status, email, name, odd score and very old date can be passed on as well as dates; "Ask the hiring manager" already picked; a short request under the name in the email ([decision 68](decisions.md)).

**What changed:**
- **Please check** opens with one line per kind of problem and two choices. With the choices as they are, Continue goes straight to Hiring managers.
- **The boxes** are shown only for the kinds the office fills in, and for rows only it can fix.
- **`src/core.js`**, option `askManager` (the page always uses it): candidates who only miss such details are stuck, with `asks` listing what to ask. The email, picture and PDF show the request.
- **Summary:** "Missing: … Mike Torres is asked for it in the email", with Fill it in myself.
- **Report date:** an early date that puts many status dates in the future is pointed out in the date bar.
- **"Skip everything left and go to the emails"** is no longer on the first screen (Continue does that job); it is still on the next ones.

**Result on the messy 100 rows:** from 75 stuck and 7 to check to 82 stuck and 0 to check.

**Tests:** 6 new ones in `tests/ask-manager.test.js`; 102 pass.

**Checked** (headless Chrome; no errors in the page): the messy file and the sample with the choices as they are; filling in some kinds, leaving boxes blank, Back at each step, Fill it in myself; the report date changed on the new screen; files with rows only the office can fix; the guide forwards and back; the checks of sections 45 to 54 again.

## 56. Wording: "Leave it to the hiring manager"

**Asked for:** "is ask the hiring manager really the correct wording? can you suggest something else". I chose the agent's suggestion ([decision 69](decisions.md)).

**What changed:** "Ask the hiring manager" is now **Leave it to the hiring manager**, and "I'll fill it in" is **I'll fill it in now**, with a clearer line above them. The guide, the boxes screen, the summary and the upload log use the same words. Wording only: who is stuck and what the email asks are the same.

**Checked** (headless Chrome; no errors in the page): the messy 100 rows, with and without the guide. 102 tests pass.

## 57. Fixes from QA round 5

**Asked for:** review the evaluation of the two QAs and fix the prioritised items. Answers to QA's questions: fix the two High and the Medium faults; the newer row wins for someone who applied again; two managers: the tool asks; a missing detail within the time limit stays On track; and, as recommended, ask for the email when two rows share a name and job, and say so when some candidates are in no email ([decisions 70 to 74](decisions.md)).

**What changed:**
- **R5-17 (High):** choosing a manager for one candidate no longer gives everyone in that job the same manager, and no job rule is saved. A job rule is made only for "Set all to", or when every candidate in the job got the same manager.
- **R5-1 (High):** the preview is the email that will be sent: it is rebuilt every time the numbers are recalculated.
- **R5-2:** "Sent ✓" is set only after the copy worked and the email window opened. Otherwise a red note stays on the Send screen (or a message box on the main page), and the Gmail guide's "Open Gmail" button marks it sent once the window opens.
- **R5-3, R5-11:** the summary names candidates only the office can fix, with a **Fix them** button.
- **R5-4:** what was typed on Please check is kept on Back, Skip everything left, Finish later and Esc. A typed mistake keeps you on the screen.
- **R5-5:** Continue after Finish later keeps the list of answers.
- **R5-6, R5-18:** the summary says who gets the email when rows name different managers; a picked row that is then deleted is dropped and the candidate asked about again.
- **Questions 1 to 5:** decisions 70 to 74.
- `src/core.js`: `furthestRow` (newer active row), `managersDiffer`, `sameNoEmail`, on-track `asks`. `src/app.js`, `index.html`: the rest.

**Tests:** 6 new ones in `tests/qa-round5-fixes.test.js`; two in `tests/ask-manager.test.js` updated for decision 72; 108 pass.

**Checked** (headless Chrome; no errors in the page): one pick in the sample; the preview after a new date; a refused copy, a blocked window and a working Gmail window; skipping with a candidate only the office can fix; typed dates kept on Finish later; the messy file's choices; the closing screen with candidates in no email. Not done: the other Low items in the QA report (R5-7 to R5-10, R5-12 to R5-16), the real folder window and a real email app.

## 58. Fixes from the QA recheck

**Asked for:** fix the six findings in `qa/round5/second/recheck/RECHECK.md`, add regression tests (also in the browser), update `rules.md` for decisions 70 to 74 and fix outdated instructions in the interface. Not pushed; returned for independent QA ([decision 75](decisions.md)).

**What changed:**
- **1 (High), explicit skip:** a row set back to skip beats the group's "Set all" box; the box follows the rows; a job rule is saved only when every candidate in the job has the same manager.
- **2 (High), held candidate:** a candidate held for a manager pick is in nobody's email, footer or other-job note until picked (`result.held` in `src/core.js`). Office accounting is unchanged.
- **3 (High), deleted pick:** the old answer is forgotten, and a note on the summary says the candidate's new state until the office clicks "That is right".
- **4 (High), broken addresses:** a broken address no longer links candidates ("shares the email…").
- **5, two rows with no email:** the second row stays with the office while the first has a typed email; the footer names the person once.
- **6, new recipient:** the sent mark belongs to the address; a changed email (date, counts) shows a red "send it again".
- **Decision 72 follow-up:** subject "Details needed for N candidates" when nobody is stuck; the email in the file shown for a nameless on-track candidate; these candidates can be filled in on Please check.
- **Interface text:** the choice line, the guide and the summary no longer say that everyone with a missing detail is stuck.
- **`rules.md`:** sections 3, 5 and 7 updated (decisions 70 to 74), with the approval of the product owner.

**Tests:** 4 new in `tests/qa-round5-fixes.test.js` (112 pass); browser checks in `tests/browser/recheck-round5.js` (run by hand, 9 checks: skip kept, deleted pick, new recipient, no page errors).

**Not done:** the Low items still open from the QA report; native folder window; real email apps.

## 59. Fixes from the review of changelog 58

**Asked for:** fix the three High findings in `qa/round5/second/section58/REVIEW.md`, with regression tests that use QA2's own cases; also the half-answered pair with no email, and the deleted pick that did not match `rules.md`. Kept local until QA has checked it ([decision 76](decisions.md)).

**What changed:**
- **1 (High), skip and a saved job rule:** skip is now stored as a choice of its own (`settings.skips`, option `skips` in `src/core.js`) and beats the rule, after Back, after a reload and with a rule from an earlier week. The rule stays for the others. ⚙ Settings shows how many candidates are on skip, with "clear".
- **2 (High), shared-address note:** it is written after it is known who is held, and leaves held candidates out. After a pick, the candidate is an ordinary one again.
- **3 (High), broken addresses:** one check (`idEmail`) is used for every place an email identifies someone: grouping, saved answers, "also applied for", people with several rows. The boxes where you type an email use the same check.
- **Half-answered pair:** both rows wait for the office until both are answered. Each row says which other line needs an answer.
- **Deleted pick:** the summary says what the row that is left contains, and the candidate is in no email until "That is right" is clicked. The message, `rules.md` and the tool now say the same.
- **`rules.md`:** sections 3 and 4.

**To know:** a candidate with a broken or missing address can only be recognised by the row number, so a manager or a skip chosen for them is not remembered next week.

**Result:** the counts for the five test files are the same as in QA2's table.

**Tests:** 6 new ones in `tests/qa-round5-fixes.test.js`, and the half-answered pair test changed to the new rule; 118 pass. New browser script `tests/browser/section58.js`: 20 checks that read the saved email files. QA2's own browser cases and balance check were run again from a copy, with no page errors.

**Not done:** an email that changed after it was sent still counts as sent on the last screen (QA2's second workflow question, for the product owner); the remaining Low items; the real folder window; real email apps.

## 60. Fixes from the review of changelog 59

**Asked for:** fix the two findings in `qa/round5/second/section59/REVIEW.md`, and stop the last screen from saying "completed" while a sent email has changed. Kept local until QA has checked it ([decision 77](decisions.md)).

**What changed:**
- **59-1 (High), next file:** choices tied to a row number were left out of the stored settings but stayed in memory while the page was open, so the next file could pick them up. Every new file and Start again now clear them (`forgetRowChoices` in `src/app.js`), for managers and for skips. Choices for real addresses and job rules stay.
- **59-2 (Medium), other-job note:** rows still waiting for the office are left out of "Also applied for" (`otherJobNotes` in `src/core.js`).
- **Changed after sending:** the same comparison is used on the Send screen, the step counter and the last screen. The last screen names the managers and offers Review. On the Send screen, send again or click "The email I sent is fine". Start again asks first.
- **Wording:** the summary and last screen say such candidates are "in no manager's list", because a manager's email may say that a record is being checked.

**Tests:** 1 new in `tests/qa-round5-fixes.test.js` (119 pass). New browser script `tests/browser/section59.js`, 29 checks: broken and blank addresses, with Start again and with a direct upload, reading the saved email; a real address still remembered; the other-job note; changed, accepted, changed again, sent again, back to the sent version, new sign-off, new address. The two earlier browser scripts still pass (20 and 10). QA2's own cases for these findings and their balance check were run again from a copy.

**Not done:** the remaining Low items; the real folder window; real email apps.

## 61. Submission preparation

**Asked for:** QA2 passed the build of section 60 ([review](qa/round5/second/section60/REVIEW.md)). Refresh the test evidence and the session logs, keep the known limitations, and leave QA scratch files out of the package. **No change to the tool.**

**What changed:**
- [evidence/test-output.txt](evidence/test-output.txt): the full run, 119 of 119.
- [logs/](logs/): copied again, and QA2's Codex session added. Private details are hidden; [logs/README.md](logs/README.md) lists every edit.
- `.gitignore`: browser profiles and raw downloads in `qa/round5/` are left out. The reports and every file they link to are kept.

**Still open in this build** (known, and accepted for the submission):
- **From QA round 5, not worked on:** deleting every row leaves a dead end until you start again (R5-8); Undo on one typo undoes everyone with that spelling, without saying so (R5-9); "What you changed" can show another row's date when two rows join (R5-10); a newer row with a blank status is used over an older row with a status (R5-12); a "Total" row at the end of the export counts as a candidate (R5-13); the step numbers count different things (R5-15); 12,000 rows with thousands of problems take 2 to 5 seconds on some screens (R5-16).
- **From earlier rounds:** the items QA round 5 lists as "Still there" in section 5 of its [report](qa/round5/ROUND5-REPORT.md), except those fixed in sections 57 to 60 (R3-4, R3-6, R3-7, R4-5 and R4-6).
- **Not tested by anyone:** the browser's own folder window, opening the saved email in Outlook or Apple Mail, Firefox and Safari, and this build on the live page.
- **Not done yet:** a timed trial by a first-time user (`done.md` 1, 7 and 8).
- The other limits are in [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md). (It was brought up to date with sections 57 to 62 later the same evening.)

## 62. New name: Pulse

**Asked for:** "let's rebrand the whole project, the name of this system is Pulse", with a simple logo, today's line beside the name, and new web addresses at the next push ([decision 78](decisions.md)).

**What changed:**
- **Page:** the name and a small heartbeat-line logo at the top, and the same icon in the browser tab. Both are inside `index.html`, so nothing is loaded from elsewhere.
- **PDF folder:** the tool suggests a folder called "Pulse". A folder already chosen stays in use.
- **Not changed:** rules, emails, file names, colours and layout. Settings saved in the browser keep working, because their stored names are the same.
- **Documents:** the README, the guides and `docs/` use the new name and links (documentation agent, the same evening).
- **QA:** QA2 checked the renamed build and passed it ([review](qa/round5/second/pulse/REVIEW.md)).
- **Still to do:** rename the GitHub repository at the next push; the new links work only after that.

## 63. Published as Pulse, with a temporary timer

**Asked for:** "push it to github including the timer, because i will need to test Pulse on my macbook".

**What changed:**
- **GitHub:** the repository is now <https://github.com/Edison0987/Pulse> and the tool is at <https://edison0987.github.io/Pulse/>. The old live link no longer works.
- **Temporary timer** ([decision 79](decisions.md)): <https://edison0987.github.io/Pulse/index-timer.html> is the same page with a timer for recordings. To remove it, delete `index-timer.html` and `temp-timer.js`.
- **Evidence and logs:** refreshed.

**No change to Pulse itself:** the build is the one QA2 passed in section 62.

## 64. Please check, grouped by what is missing

**Asked for:** "can you separate them by groups … all those with missing status dates go together, all those with missing email go together, each group should have each header title so that the user can be guided". My answers to the agent's questions are in [decision 80](decisions.md).

**What changed** (the screen with the boxes, after "I'll fill it in now"):
- **Groups with a title and a count,** red ones first. The title of the group you are in stays in view while you scroll, and can be clicked to fold the group.
- **One thing per row:** a candidate who misses two things is in both groups, with "Also under: …". A missing email and a missing name of one row used to share one set of boxes; "Keep as is" and "Remove this row" still count for the whole row.
- **Less text:** the help is said once per group. "Fill" moved from the top to the group it fills, and now fills every blank date in it, also dates after the report date.
- **Small things:** a search opens folded groups; a mistake in a folded group opens it; the count is of candidates, not rows; the screen opens at its first group; the guide explains the groups.

**Not changed:** the rules, who is stuck, the emails, and what each answer does.

**Checked:** 119 tests pass. New browser script `tests/browser/groups.js`, 22 checks (the owner's 100 rows, `messy.csv`, two problems on one candidate, only some kinds chosen); the three earlier scripts pass (29, 20 and 10). With 12,000 rows and 3,691 boxes the screen shows in about 1.5 seconds.

## 65. Recording timer removed

**Asked for:** "im done with the timer, feel free to remove it now".

**What changed:** `index-timer.html` and `temp-timer.js` (section 63) are deleted, here and on the live site. **No change to Pulse itself:** `index.html` and `src/` never used them.

## 66. Fixes from the review of section 64

**Asked for:** fix the three findings in `qa/round5/second/section64/REVIEW.md` (grouped Please check, [decision 80](decisions.md)).

**What changed:**
- **1 (Medium), a missing email hid other problems:** every problem is now listed on its own, in its own group: a missing email or name, an unclear or very old date, an odd score, an unknown status. Before, a missing email hid the others until it was answered, and only one of the others was shown at a time. A status, date or score still waits when the candidate's rows disagree, because it depends on which row is picked.
- **Counting:** "Please check (N)" counts a candidate once, also with several problems. The summary lists every answer given for one candidate.
- **2 (Medium), a mistake hidden by a search:** when a save stops, Pulse goes to the first mistake: it clears the search, opens a folded group, scrolls to the box and puts the cursor in it. The message says who and what, for example "Finn Gray needs fixing. Date: after the report date." The other answers stay. Hiring managers works the same way. A corrected mistake is no longer marked.
- **3 (Low), narrow screens:** up to 700 pixels wide, each candidate's answer is under their name, with no scrolling sideways, and the title of the group stays in view.

**Not changed:** the rules, who is stuck and the emails.

**Checked:** 119 tests pass. New browser script `tests/browser/section64.js`, 28 checks: a missing email together with each of the four other problems, answered either way round, reading the saved email; four problems on one candidate; mistakes behind a search and a folded group, on both screens; 420 pixels wide. The four earlier scripts pass (22, 29, 20 and 10), and QA2's nine cases for this screen were run again from a copy.

**QA:** QA2 passed this build on 16 Dec ([review](qa/round5/second/section66/REVIEW.md)). **Still open (Low):** when an unknown status and other details of one candidate are answered together, Back shows only the status to change again. The other answers are kept and used; to change them, upload the file again.
