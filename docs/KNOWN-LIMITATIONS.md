# Known limitations

What Pulse (called Stuck Candidates until 15 Dec 2026) does not do, or does not yet do correctly, as of **16 Dec 2026, 14:50 (UTC+8)**. The build is the one listed in [SUBMISSION-CHECKLIST.md](SUBMISSION-CHECKLIST.md) (CHANGELOG §0–66, 119 tests). It is **online** since 16 Dec 14:41 (commit `8896cd6`).

The limitations fall into four groups:
1. Limits that come from the export itself.
2. Limits that come from deliberate design choices.
3. Defects found by independent QA that are still open.
4. Things not verified, or only partly.

> **Independent testing:** QA round 4 covered CHANGELOG §26–34 and then checked the §35 fixes. **Round 5 (15 Dec) covered §36–56**, by two QA agents working separately ([report](../qa/round5/ROUND5-REPORT.md), [second report](../qa/round5/second/ROUND5-REPORT.md)). The second one then rechecked each round of fixes (§57, §58, §59) and **approved the §60 build** ([review](../qa/round5/second/section60/REVIEW.md)). It also **passed the renamed build (§62)** ([review](../qa/round5/second/pulse/REVIEW.md)). On 16 Dec it checked the grouped Please check screen (§64, [review](../qa/round5/second/section64/REVIEW.md)), and **passed the fixes, which are the current build** (§66, [review](../qa/round5/second/section66/REVIEW.md)), with one Low finding left (§66 below). The documentation agent ran `npm test` (119 of 119) and the five browser scripts (109 of 109 checks) on the current build, and walked through it in headless Chrome: no errors in the page.

---

## 1. Limits of the export

- **A missing date can make a candidate "stuck" who isn't.** A candidate with no usable status date counts as stuck (decision 64), because the tool can't tell how long they have waited. Someone who moved yesterday is then on the follow-up list until a date is typed in.
- **"Stuck" means the record hasn't moved, not that nobody acted.** The export has no call log, emails or interview dates.
  - "Assessment Completed for 5 days" is a prompt to check, not proof that the candidate was ignored.
  - An "Interview Scheduled" candidate's interview may still be ahead; the next step says to check the date first.
- **There is no unique application ID.** An application is identified by email, job title **and** name (decision 15). That stops different people on a shared or placeholder email being merged. The flip side: one person whose name is spelled two ways ("Ana" and "Anna") becomes two applications, each with a "check they really are different candidates" note (decision 40).
- **A candidate with no valid email can't be recognised across rows or from week to week.** When two rows share a name and job and neither has a valid address, the office must settle **both** rows before either candidate is on a list (decisions 73 and 76). A single such row is left to the hiring manager. A manager or a "skip" chosen for a candidate without a valid address counts for that file only and must be chosen again next week (decision 77).
- **The thresholds and next steps are our assumptions, not the customer's process.** The customer only said "more than a week". The 2-day and 3-day limits, the pipeline order and every suggested next step are ours. Limits can be changed in Settings; the next-step wording of the standard statuses can't.
- **Unknown statuses need the office manager.** Rejected, Hired and Withdrawn are finished by default. A status one or two letters off a known one is corrected by the tool (decision 54). Any other unknown status goes to **Please check**, where it can be mapped to a known status or kept as a new status with its own limit (decision 42).
- **Dates written as `05/11/2026` can't always be read.** When most of the file shows which way it writes dates, the tool follows that (decision 47). When nothing shows it (a tie, only 1–2 day-first dates, or every date on days 1–12), each such candidate counts as stuck and the manager is asked for the date, unless the office manager picks **I'll fill them in now**, then picks a reading or uses **Fill all blank dates: month-first / day-first** (decision 50). QA suggested asking once per file instead; still open (DECISION-LOG H).

## 2. Design choices

- **Settings live in one browser.** Manager emails, saved job → manager rules, changed limits, finished and added statuses, remembered spellings, the chosen email app, the PDF folder and the tour switch are lost if browser data is cleared, or if another computer or browser is used. Two open tabs can overwrite each other's settings.
- **Choices made in the fix window apply to that report only.** That covers typed values, picked rows and dates, deleted rows, corrected rows, retakes and Sent marks. They are asked again on the next upload until the data is fixed in Discovered. (Remembered spellings, added statuses and job → manager rules are the exceptions: they are kept.)
- **"Edit this row" starts from a guess.** For a damaged row the tool fills in its best guess (decisions 43 and, for a value left out in the middle, §36); the office manager must check it against Discovered. A row run together by a stray quote mark can't be edited in the tool; the file has to be fixed.
- **Nothing is sent automatically.**
  - Gmail and Outlook on the web: the tool opens the compose window and shows a four-step guide, but the office manager still pastes the email and attaches the PDF. Removing those steps would need the tool connected to the email account (decision 39).
  - Outlook desktop and Apple Mail get a downloaded ready-email file.
- **"Sent ✓" means Send was clicked, not that an email left.** The tool can't see the email app. There's an undo. Since §57 nothing is marked if the copy fails or the email window is blocked, and since §60 an email that changed after sending no longer counts as sent.
- **The email picture shows at most the 40 most overdue candidates.** It says so, and the attached PDF lists everyone.
- **The PDF can't show every letter** (decision 35). It prints Western European letters exactly, drops accents from some others (Łukasz → Lukasz), and prints Chinese characters and emoji as "?". The PDF and the page say when this happened, and the email picture is always exact.
- **Managers whose candidates are all finished get no email** (decision 34). They are still listed in the Send emails step, marked "–" and "no email needed".
- **The tool now guesses three things by itself (decision 54).** Each guess is listed on the summary under "What the tool assumed for you", with Change or Undo, and the email asks the manager to check a guessed row. But:
  - **A typo of a finished status** ("Rejectd") is read as that status, so the candidate leaves the emails with only a line on the summary. See also R5-9 below.
  - **Rows that disagree:** the furthest-along status wins. If a candidate really did go backwards (for example from Offer Sent back to an interview), the email shows the wrong status until someone clicks Change. (Two cases are no longer guessed or were changed in §57: a later active row after a finished one wins, and rows that name different hiring managers wait for the office.)
  - **A same-day clash with a finished status** (for example Interview Requested and Rejected on the same date) is judged finished, so the candidate is in **no** email and no manager is asked to check (seen on `data/owner-tests/messy-100-records.csv`, Iris Tan).
  - **A guessed row with no date** (Leo Lim on the same file: Interview Scheduled with no date) is used as the furthest step, so a row with a good date loses to one without. The candidate counts as stuck and the manager is asked for the date.
  - **A status typo** is corrected only when it is one or two letters off and clearly closest to one status; anything else is still asked about.
- **Details left to the hiring manager (decision 68).** "Leave it to the hiring manager" is already picked, so clicking Continue is enough. The price of that:
  - **Some candidates still wait for the office,** even when everything is left to the manager: an unknown status, a damaged row, two rows with the same name and job but no valid email (Bea Lake in the 100-row file), and rows that name different hiring managers. Until they are settled they are in no manager's list; the summary and the last screen say so.
  - **The reply comes back by email.** The tool can't read it, and typed answers are for one report only, so the same candidates are asked about again next week until Discovered is updated.
  - **Wording:** under "What you changed", a candidate with no hiring manager (Eli Kim in `sample.csv`) is shown as "Left to the hiring manager", although nobody is asked until a manager is chosen. "What the tool assumed for you" says it correctly. On **Please check**, the orange line says the tool "can't read the row, or doesn't know the status" also for rows that are there because two of them have no email (Jo King in `messy.csv`); the next screen gives the right reason.
- **The folder for the PDFs (decision 67)** works in Chrome and Edge only, has to be chosen once by hand, and the browser may ask for permission again. Emails for Outlook (desktop) and Apple Mail still go to Downloads.
- **The page shows only the upload area and the report date (decision 56).** Everything else is in the window. These parts of the old page are hidden, not deleted, and **can't be reached now**: the per-email buttons **Copy email**, **Download PDF**, **Copy as text** (a text table for email apps that block pictures) and **Copy subject**; **Download all emails (.txt)**; **Download stuck list (.csv)**; the **Everything in the file** table; and **Upload log** in the menu, so the log can't be opened again after it is closed, and once "Show this log every time" is unticked nothing in the page turns it back on. The "Send with…" choices still copy the email and download the PDF.
- **"Skip" is remembered.** A candidate with a valid email who is left on "skip" stays without a manager in later weeks too, even when their job has a remembered manager, until someone chooses one or clears it in ⚙ Settings (decision 76). The red bar still counts them if they are stuck.
- **Closing the window keeps your answers only until the next upload.** **Continue with [file] →** reopens it where it was left; uploading the file again starts over.

## 3. Open defects from independent QA

Sources: [round 5](../qa/round5/ROUND5-REPORT.md) (which re-checked the older ones), [round 4](../qa/round4/ROUND4-REPORT.md), [round 3](../qa/round3/ROUND3-REPORT.md) and [round 2](../qa/round2/ROUND2-REPORT.md), with QA's severity ratings. **All of them are Low.** Every Critical, High and Medium finding is fixed, and the product owner went ahead to submission preparation with these open (§61).

| # | What happens | Status now |
|---|---|---|
| §66 (QA2) | If an unknown status and other details of the same candidate are answered together, **Back** shows only the status to change again. The other answers are kept and used; to change them, upload the file again. | Open (QA2, 16 Dec) |
| R5-8, R3-5 | Deleting every row is a dead end: Back opens an empty, broken Hiring managers screen. Start again or a new upload recovers. | Open (QA round 5) |
| R5-9 | **Undo** on one corrected typo undoes it for everyone with that spelling, and the button doesn't say so. It only causes extra questions, never a wrong email. | Open (QA round 5; the button is unchanged in `app.js`) |
| R5-10 | When a typed email joins two rows, "What you changed" can show the other row's date. The email is right. | Open (QA round 5) |
| R5-12 | If the newest row has a blank status, it is used over an older row that has one, so the manager is asked for a status the file contains. | Still there (re-run by the documentation agent on the current build) |
| R5-13 | A "Total" row at the end of the export becomes a stuck candidate called "Total", with no manager. | Still there (same check) |
| R5-15 | The step numbers count different things: on the sample, Hiring managers shows 12 (10 candidates + 2 email addresses), then 10 on its own screen. | Still there (seen in the same walk-through) |
| R5-16 | 12,000 rows with thousands of problems: 2 to 5 seconds on some screens. The normal 12,000-row file stays under 0.9 s a step. | Open (QA round 5). The development agent measured about 1.5 s for the screen with the boxes after §64 |
| R4-7 (part) | A manager written only in lower or upper case ("dana wu") is greeted "Hi dana,". (Job spellings across the file were fixed in §36.) | Open; a decision for the product owner (QA question 4) |
| R4-10 | Duplicate rows with the date written two ways (`12 Nov 2026` and `11/12/2026`), in a file that doesn't show its date style, are not merged: the manager is told the records disagree, though they don't. | Open (QA round 5) |
| N8 | A placeholder job title (`TBD`) stops duplicate rows being detected: two identical rows are listed twice. | Still there (documentation agent, current build) |
| N10 | A manager named "Mike Torres, Jr." is greeted "Hi Jr.,". | Still there (same check) |
| D19 | An Excel `sep=,` first line isn't handled: the file is reported as missing all its columns. | Still there (same check) |
| R3-8 | A 4–4½ s upload log for 12,000 rows on a 4× slower computer. | Open (QA round 4); not run in round 5 |
| R3-3, R3-10 | Ready-email file names with a double quote or accents; a PDF overflowing for one person with 36+ applications. | Still there (QA round 5) |

Also cosmetic: the stray-quote warning says "1 line of the file were swallowed", and the trailing-comma note says "Every row ends…" even when only most rows do.

**Fixed, and by whom:**
- Round 1 (D1–D16) and round 2 (N1–N5, N11, N12) findings, and round 3's R3-1 and R3-2: see CHANGELOG §9, §25–27.
- Round 4: R4-1 (High), R4-2 and R4-3 (§35, checked by QA); the problems QA then found when rows join (§36); N6, R4-4, R4-8, R4-9, R4-12, R4-13 and job spellings (§36). §36 was checked by the development agent with QA's scripts, not by QA itself. A re-run by the documentation agent on 14 Dec confirms N6: a row with the manager left out is now flagged as damaged, and no fake "Offer Sent" manager is created.
- Round 5 (§57–60, rechecked by the second QA agent): R5-1 to R5-7, R5-11, R5-14, R5-17, R5-18, and the new findings from each recheck. These include the older R3-4 (blocked window still marked sent), R3-6 (sent mark after a change), R3-7 (deleted pick), R4-5 and R4-6 ("still missing"). R3-9 can no longer be reached. N9 and R3-11 (12,000-row speed) are now under 0.9 s a step.
- N7 is closed as a decision, not a fix (decision 40).

**Tests that fail on purpose:** QA's acceptance tests R-03 and R-04 expect dates on days 1–12 to be read month-first. Under decision 47 the tool asks about them instead. Since decision 64 (no usable date counts as stuck), QA's older scripts have 21 more checks that expect such candidates to be held, so 31 of 45 acceptance tests pass; QA checked each one, and none is a regression (round 5 report, section 5). QA's view is "defensible, but I'd adjust it"; see DECISION-LOG H.

## 4. Not verified, or only partly

- **The live page.** Its files are identical to the ones QA2 passed (checked by the documentation agent, 16 Dec, 14:48), and the development agent reports all 28 checks for §66 passing on it. QA has not tested the live page.
- **Just after an update, a browser can still run its saved copy of the old version.** The product owner saw this on 16 Dec: the browser may reuse a saved file for about 10 minutes. Ctrl+Shift+R (Cmd+Shift+R on a Mac) loads the new one.
- **The browser's own folder window and permission message** (§54). An automatic test can't click them. Also not checked: whether Chrome remembers the folder when the page is opened from disk.
- **The window and the tour have no automated tests.** `npm test` covers the rules, the email, the picture and the PDF. Everything on screen was checked by hand or by scripts outside `npm test` (`tests/browser/` and `qa/`), which need Chrome and are run by hand.
- **A first-time user.** Criteria 1, 7 and 8 of [done.md](../done.md) need a person who has never used the tool, timed, with only the one-page guide. Not done yet.
- **Sending a real email.** The product owner sent one through Gmail on 13 Dec, 10:41, before the on-screen Gmail guide existed. Nobody has opened a ready-email file in Outlook desktop or Apple Mail, and no delivered email from the current version is recorded. (The product owner's recordings of 16 Dec show the Gmail route.)
- **Other browsers:** all agent and QA browser checks used Chrome on Windows. The product owner ran Pulse by hand in Chrome on a MacBook (16 Dec, 00:55, before the fixes of §66) and an **earlier version** in Microsoft Edge on Windows (14 Dec, before the 3-step window). Pulse itself has not been tested in Edge. Firefox and Safari have not been tested.
- **Setup time:** the product owner tried the README and said it was well under 10 minutes. It's not recorded whether that was on a separate, clean computer. The online page needs no setup at all.
- **Accessibility and multiple tabs:** keyboard-only use, screen readers, and two tabs at once.
- **Real Discovered exports.** Testing used the sample, made-up files, and the product owner's own test files (`data/owner-tests/`). No real export has been tried.
- **What has been verified:**
  - `npm test`: 119 of 119 pass, and `tests/browser/` 109 of 109 checks (documentation agent, 16 Dec, 14:48, on the current build).
  - The product owner tried the §66 build by hand on 16 Dec: "i checked it and it looks good".
  - Counts from `src/core.js` at 1 Dec 2026, with the page's own settings (same check): `sample.csv` 29 stuck, 0 to check, 11 on track, 4 finished; `messy.csv` 16, 4, 3, 1; both 100-row files 62, 2, 18, 9 (at 15 Dec: 80, 2, 0, 9); the 30-row file 18, 0, 9, 3. These are the numbers in the second QA's table too.
  - `src/core.js` reads the 12,000-row file in about 0.5 s in Node (same check).
  - QA's checks, in `qa/round5/` and earlier rounds. In round 5, QA wrote its own version of the rules, sharing no code with the tool; the two agreed on 8 files and 1,000 random ones, apart from a few differences explained in the report.
  - The development agent's own Chrome checks, as reported in CHANGELOG §35–66.
  - The documentation agent's walk-through of the current build in headless Chrome (16 Dec, about 14:40), with `data/sample.csv`, `tests/fixtures/messy.csv` and `data/owner-tests/messy-100-records.csv`: the tour on the first three screens, both choices on Please check, a typed date, the screen for what only the office can fix, Clashing details, Hiring managers, the summary with the red bar, Send by Gmail and by Copy, the folder question, "Almost done", "You have completed the process", Start again (both answers), Send again after adding candidates, and Continue. No errors in the page.
  - The three files in `data/owner-tests/` are read without errors by `src/core.js` in Node (documentation agent, 14 Dec, evening).
