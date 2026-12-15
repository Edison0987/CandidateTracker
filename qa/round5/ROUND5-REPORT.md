# QA round 5: CHANGELOG §36–56

Independent review, 15 Dec 2026, against [docs/CHANGES-FOR-QA-ROUND5.md](../../docs/CHANGES-FOR-QA-ROUND5.md). Read only: no code, tests or docs were changed. Everything I wrote is in `qa/round5/`.

## Summary

**Not ready to submit yet: one fault sends candidates to a manager nobody chose for them.** It is a small fix.

In total: 2 High, 6 Medium, 10 Low. None is Critical.

**Reading the file is right.** I wrote my own version of the rules, sharing no code with the tool, and compared the two:
- They agree on every candidate in 8 files at 3 report dates, and in 1,000 random files (15,178 candidates). The few differences are explained in section 4.
- Your tables of expected counts are correct.
- With nothing filled in, every saved email on 4 real files lists exactly the right people. The text, the PDF and the picture agree.

**The faults are in the window, once the office starts answering.** Fix these before submission:

1. **(High) Choosing a manager for one candidate gives them everyone in that job.** Found by the second QA, confirmed by me; I had missed it.
2. **(High) The preview can show an old email.** After **Finish later**, a new report date or a Settings change, then **Continue**, what is sent is different from what you reviewed.
3. **(Medium) "Copied" and "Sent ✓" when copying failed.** The screen tells the user to paste an email that isn't on the clipboard.
4. **(Medium) "Skip everything left" loses the rows only the office can fix.** They are not named, and there is no button back to them.
5. **(Medium) Typed answers vanish without a warning** on Finish later, Esc, Back and Skip.
6. **(Medium) After Finish later on the summary, earlier answers stay active but are no longer listed,** so they can't be checked or undone.
7. **(Medium) Two managers on one candidate:** the summary doesn't say that the managers differ.
8. **(Medium) Deleting the row you picked** can quietly put a candidate back to "finished", in no email.

There are also five decisions for you, in section 7. The most important: someone rejected in October who applied again in November is in no email.

**A second QA also tested this build.** Their report is [second/ROUND5-REPORT.md](second/ROUND5-REPORT.md). Section 8 says where we agree and differ.

## 1. Build tested

All four fingerprints in the brief matched at the start. All 40 files I recorded (`hashes-start.txt`) were unchanged at the end.

| File | sha256 (first 12) |
|---|---|
| src/core.js | c238b23818b8 |
| src/app.js | 3bf9488d531c |
| src/export.js | f813bab44af0 |
| index.html | e1aea3c822f8 |

Browser: headless Chrome 158, page opened from disk, outside network blocked. Nothing was sent to anyone.

## 2. Results by label

| Label | What |
|---|---|
| **PASS** | Core checks 15; browser checks 59; `npm test` 102 of 102 |
| **FAIL** | Browser checks 30, all covered by the findings in section 3. Several checks can belong to one finding. |
| **PRODUCT DECISION** | See section 7 |
| **KNOWN LIMITATION** | The picture shows the 40 most overdue, so people with no date can fall outside it. The PDF has everyone (decision 28). At 420 pixels wide, the tour card covers "Finish later" until "Got it" is clicked (decision 61). |
| **OUTDATED TEST** | 21 older checks that expect a candidate with no usable date to be held. Decision 64 changed that. List in section 5. |
| **NOT RUN** | See section 6 |
| **BLOCKED** | The browser's own folder window and permission message: they need a person |

Another 25 checks only record behaviour (INFO).

## 3. Findings

Report date 1 Dec 2026 unless stated. All are CONFIRMED in Chrome unless stated. "New" means not reported before.

### High

**R5-17. Choosing a manager for one candidate assigns everyone in that job.** Found by the second QA (their F1); reproduced independently. (M1, M2)

- **File:** `data/sample.csv`.
- **Steps:** on Hiring managers, choose Dana Wu for **Rosa Smith only**. Leave the other nine Electricians on "— skip —" and "Set all to" on "choose". "Remember for future Electrician candidates" is ticked by default. Save.
- **Saw:** all ten go to Dana: 15 stuck and 4 on track becomes 21 and 8. The message says "1 manager chosen", "What you changed" lists only Rosa, and the red warning disappears. A rule is saved, so next week's Electricians go to Dana as well.
- **With "remember" unticked:** only Rosa moves, and nine still have no manager. That is right.
- **Expected:** "skip" means skip. The screen says "leave it on skip to decide later. They are not in any email until they have a manager."
- **Why High:** nine candidates go to a manager nobody chose, with the default settings, and the only warning is removed.
- **Cause:** `saveManagerPicks` in `src/app.js` treats a single pick as "the same manager for everyone", because it ignores the blank ones.
- **Fix (small):** make the job rule only when "Set all to" was used, or when every candidate in the job has the same manager and none is on skip.

**R5-1. The preview shows an old email after Finish later and Continue.** New. (B-stale-1, 2, 3; F1-1)

- **File:** `files/two-managers.csv`.
- **Steps:**
  1. Go to Dana Wu's Send screen. It shows 1 stuck.
  2. Click **Finish later**.
  3. Change the report date on the page to 10 Dec.
  4. Click **Continue**.
- **Saw:** the heading says "2 stuck" and the subject says "as of 10 Dec", but the preview below still shows the 1 Dec email with 1 candidate. Going to another manager and back doesn't refresh it. The email saved from that screen lists 2 candidates.
- **The same happens** after changing a day limit in Settings (heading 0 stuck, preview 1 stuck) or typing a sign-off (missing from the preview).
- **Expected:** the preview is the email that will be sent.
- **Why High:** the Send screen is the only place an email is reviewed, and the report date is the only control on the page when the window is closed. `done.md` criterion 5 depends on it.
- **Fix (small):** clear the stored previews whenever the results are recalculated, not only when the date is changed inside the window.

### Medium

**R5-2. "Copied" or "Sent ✓" when nothing was copied or opened.** The copy part is new; the blocked window is R3-4, still open. (B10-1, 2, 3)

- **Steps:** make the browser refuse to copy, then choose **Copy the email + PDF**.
- **Saw:** the manager is marked "Sent ✓ Copied", and the note under the button says "The email is copied…". A message that disappears says it could not copy. With Gmail, the guide also says "The email for Dana Wu is copied".
- **Also:** if the browser blocks the Gmail window, the manager is still marked "Sent ✓ Gmail". The guide does say the window was blocked.
- **Expected:** no mark, and a lasting message that says what to do.
- **Risk:** the user pastes whatever was on the clipboard before, or thinks the manager was told.
- **Fix (medium):** mark as sent only after the copy or window succeeds. If it fails, show "Not sent: copying failed" with **Try again**.

**R5-3. "Skip everything left" hides the rows only the office can fix.** New; includes R4-6, still open. (A6-1, D1-1, O1-R4-6)

- **File:** `files/office-only.csv` (one normal candidate, one with the status "On Hold").
- **Steps:** on Please check, click **Skip everything left and go to the emails**, then **Back** to the summary.
- **Saw:** the step button says "Please check (1 missing)", but there is no Back button, no link, and the candidate isn't named. The only way back is Finish later, then Continue, which nothing explains.
- **On `messy.csv`:** Ray Ru's damaged row has no manager, so it is in no email and is named nowhere on the summary.
- **Expected:** the brief asks that these are never lost and still shown after skipping ahead.
- **Fix (small–medium):** list them on the summary ("2 candidates need you: Hal Ito, Ray Ru") with a **Fix them** button, and keep Back.

**R5-4. Typed answers are lost without a warning.** New. (A5-5, A5-6, C17-1, C17-2, F6-1)

- **Steps:** on Please check, choose to fill in dates and type one. Don't save. Then do any of these:
  - click **Back**, then Continue;
  - click **Skip everything left**;
  - click **Finish later**, then Continue;
  - press **Esc**, then Continue.
- **Saw:** the box is empty each time, with no warning. After Skip, the manager's email asks for the detail the user had typed. The choices on the first screen ("I'll fill them in now") are also forgotten by Finish later if Continue wasn't clicked first.
- **Expected:** kept, or a warning.
- **Works:** saved answers are kept, and changing the report date keeps typed ones.
- **Fix (medium):** save what is typed when leaving the screen, or ask "Keep what you typed?".

**R5-5. After Finish later on the summary, answers are applied but no longer listed.** New. (C17-3, F4-1)

- **File:** `messy.csv`.
- **Steps:** set Ida Jones' status to Offer Sent and save. Leave another row open, so something is still missing. On the summary, click **Finish later**, then **Continue**.
- **Saw:** the window starts again from Please check. Ida's Offer Sent is still used in the numbers and the email, but "What you changed" says "0 details filled in". She is no longer listed on Please check either.
- **Expected:** the answer stays visible and can be undone, as the summary promises ("To undo something, go ← Back to its screen and clear it").
- **Fix (small–medium):** when Continue starts again, keep the record of what was answered.

**R5-6. Clashing rows that name two managers: the summary doesn't say so.** New. (A7-2)

- **File:** `files/clashes.csv`. Alex Rivera has Offer Sent on 10 Nov under Mike Torres, and Interview Requested on 25 Nov under Dana Wu.
- **Saw:** Alex goes to Mike. The summary says "Rows disagree… Used Offer Sent, the furthest step; the email asks the manager to check". Dana isn't mentioned there or in Mike's email. The managers show only after clicking **Change**. Change itself works.
- **Expected:** the user can see that the choice also decided who is told.
- **Fix (small):** add "Mike Torres gets the email; the other row says Dana Wu". Who *should* get Alex is question 2 in section 7.

**R5-18. Deleting the row you picked silently reverses the result** (R3-7, still open; raised from Low). Found again by the second QA (their F5); reproduced. (D-1, O1-R3-7)

- **File:** `files/pick-then-delete.csv`. Ada Tech was Rejected on 1 Oct under Dana Wu, and is a New candidate on 1 Nov under Mike Torres.
- **Steps:** on the summary, **Change** and pick the New candidate row. Then **Review or delete rows** and delete that same row.
- **Saw:** Ada is "finished" again and in no email. No message says the pick is gone. "What you changed" says "Used line 3 (Rejected, 1 Oct 2026)" and "Removed line 3 (New candidate)"; Rejected was line 2.
- **Expected:** a message that the picked row was deleted, and the candidate held until a new pick.
- **Fix (small):** drop a pick when its row is deleted, say so, and build the line from the row that is used.

### Low

| # | Finding | Evidence | Fix |
|---|---|---|---|
| R5-7 | **Sent marks outlive other changes** (R3-6, partly fixed). Adding a candidate now asks to send again. These still leave "Sent ✓" with no hint: taking a candidate off, moving people between stuck and on track, and changing the manager's email address. A new report date shows only a message that disappears. | B11-2, B11-3, S2-1, S3-1 | Small: compare the email's content and address, not only who was added |
| R5-8 | **Deleting every row is still a dead end** (R3-5), and now also causes an error: Back opens a broken, empty Hiring managers screen. After Finish later, the page says "Undo some of the removed rows" but Continue is gone. The message also says to click Continue. Start again or a new upload recovers. | F3-1, F3-2; `wireFixTools`, app.js line 2405 | Small: keep Continue, and open the delete screen |
| R5-9 | **Undo on one typo undoes everyone with that spelling,** and the button doesn't say so. "Rejectd" for Bo Ng also brings back Cy Fox. It only causes extra questions, never a wrong email. | A8-1, A8-undo | Small: "Undo (2 candidates)" |
| R5-10 | **"What you changed" can be wrong.** Two Bea Lake rows joined by a typed email: the user typed 20 Nov for one row, and the line says "Status date → 15 Nov", the other row's date. The email is right. See also R5-18. | A9-2 | Small |
| R5-11 | **"Still missing" leaves out damaged rows** (R4-5, still open). `messy.csv`: the step button counts Hal Ito and Ray Ru; the summary lists only Hal Ito as "Still to check". | A6-3 | Small |
| R5-12 | **The manager is asked for a status the file has.** Offer Sent on 10 Nov, then a newer row with a blank status: the blank row is used, and the email says "No status on file. Please reply with their current status". | A7-blankStatusNewer, A7-3 | Small: use the latest row that has a status |
| R5-13 | **A "Total" row at the end of the export** becomes a stuck candidate called "Total" with no manager, and counts in the red bar. "Remove this row" isn't offered, because the row has a name. | A-dup-2, A-total | Small: offer Remove on every row in Please check |
| R5-14 | **Unrelated people named in a note.** Candidates for the same job with the same *broken* address ("not-an-email") are said to share an email, so Mike's email can name Dana's candidates. A real shared address does the same, as intended. | r5-core A2-fuzz | Small: ignore broken addresses |
| R5-15 | **The step numbers count different things.** On the sample, "Hiring managers" shows 12, then 10 on its own screen, then "12 missing": 10 candidates plus 2 email addresses. | O2-1 | Small |
| R5-16 | **Large files with many problems are just over 2 seconds in two places.** 12,000 rows, 3,691 of them with boxes: showing the boxes 2.0–2.1 s, changing the date 2.1–2.7 s. Everything else is under 1.6 s. The normal 12,000-row file stays under 0.9 s at every step. | T8-1, T9-1 | Medium; can wait |

**Also noticed:**
- The tour says "Step 1 of 6" and becomes "of 7" after the upload. With `messy.csv` a user who reads everything sees 17 cards.
- R4-10: the same row twice with the date written two ways now tells the manager "2 records found that disagree", though they don't.

## 4. Section by section

**A. The right manager, or a clear warning**

| # | Result |
|---|---|
| 1 Counts | **PASS.** All five files match your table on screen. My own calculation gives the same numbers, 29 / 0 / 11 / 4 for the sample. The one difference is Pat Qi in `messy.csv`, a row cut short after the name. The tool treats the missing end as blank, as decision 43 says. |
| 2 Every row adds up | **PASS** for the sums. The sums also balance after R5-17: they can't tell that nobody chose that manager. 12 files at 3 dates, and 1,500 random files with random answers, deletions and dates: 0 violations. 36 candidates in the random comparison differed for one reason: the newest row had a blank or unknown status (R5-12). |
| 3 No usable date | **PASS.** Blank, unreadable, two-way and future dates are stuck, listed last, and say "No date on file" or "Check date…". No made-up days. Finished candidates are never stuck. Text, picture and PDF agree. |
| 4 Left to the manager | **PASS.** All six kinds ask for the right detail; two and three missing details combine into one sentence. Nobody appears to have been asked about a candidate with no manager. |
| 5 Filling in | **PASS** for saved answers and for switching the choice both ways. **FAIL** for answers typed but not saved (R5-4) and for choosing one manager (R5-17). |
| 6 Only the office can fix | **PASS:** never passed to a manager. **FAIL:** not shown after skipping (R5-3). |
| 7 Clashing rows | Change fixes every case: **PASS,** unless the picked row is then deleted (R5-18). Two managers: **FAIL** (R5-6). Finished then active: **PRODUCT DECISION.** |
| 8 Typos | **PASS** on 21 spellings; "Fired", "Selected", "On Hold", "Hire" and "Not Rejected" are asked about. Undo: **FAIL** (R5-9). |
| 9 Rows that join | **PASS.** My round 4 checks now pass 8 of 8. The date, status, retake and manager all stay with the right row. |

**B. The Send step**

| # | Result |
|---|---|
| 10 Sent marks | Cancel, folder cancelled, folder not writable: **PASS.** Blocked window and refused copy: **FAIL** (R5-2). |
| 11 Send again | Adding: **PASS.** Removing: **FAIL** (R5-7). New date: a short message only. |
| 12 Red bar | **PASS.** Same, right number on the summary, every Send screen and the last one, also after skipping. |
| 13 PDF folder | **PASS** with a pretend folder: choose, cancel, same file twice, folder gone, Use Downloads. The real window is **BLOCKED.** |
| 14 Six choices | **PASS.** Right address, right people, right files. The last two open no window. |

**C. The window and the tour**

| # | Result |
|---|---|
| 15 Report date | **PASS** on every screen. A typed date after the new report date is refused on Save; a saved one is flagged. |
| 16 Closing and Start again | **PASS.** "Completed" shows only when all are marked sent. Nothing carries over between files. A one-off manager stays with that person (decision 6). |
| 17 Finish later | **FAIL** (R5-4, R5-5). |
| 18 Tour | **PASS** at 1280, 1920 and 420 pixels: every tip on screen, nothing needed blocked, Back, Skip, Esc, Finish, reload and the Settings switch work. |
| 19 Speed | See R5-16. |
| 20 Older findings | Section 5. |

**D. done.md**

| # | Criterion | Result |
|---|---|---|
| 1 | First-time user under 5 minutes | **NOT RUN:** needs a person |
| 2 | No more than three stages | **PASS.** The screen numbers three steps: Please check, Hiring managers, Send emails. Your wording is "upload, review and send", and the upload comes before step 1, so you may want to align the two. |
| 3 | Good records not held up by others | **PASS.** Skip goes straight to the emails. |
| 4 | Every record clearly in one place | **PASS** for the numbers. Weak point: R5-3. |
| 5 | Emails reviewed before sending | **FAIL** (R5-1). Also, above 40 stuck candidates the preview shows 40 (decision 28). |
| 6 | No duplicate emails or wrong recipients | **FAIL** (R5-17). With nothing filled in it passes: one email per manager, only their candidates, the right address. Bea Lake is listed twice in one email (question 3). |
| 7 | One-page guide is enough | **NOT RUN:** needs a person |
| 8 | First-time user's time recorded | **NOT RUN:** depends on 1 |
| 9 | Automated tests pass | **PASS,** 102 of 102. `evidence/test-output.txt` still shows 89: refresh it. |
| 10 | Session logs kept | **FAIL for now.** `logs/` was last updated on 15 Dec at 00:17, so later work, including this round, isn't in it. |

**The five items already seen by the documentation agent: all confirmed.** Bea Lake is twice in Dana Wu's email, as numbers 13 and 24. At 1 Dec, two people on the 100-row file are within their limit and stuck only because of a missing or odd detail: her Offer Sent row and Max Bell. For the wording point, I saw it on Pia Lee's Electrician row: "Left to the hiring manager" with no manager.

## 5. Older findings and older tests

| Finding | Now |
|---|---|
| R3-4 blocked window still "Sent ✓" | Still there (R5-2) |
| R3-5 deleting every row | Still there, and worse (R5-8) |
| R3-6 sent mark after a change | Partly fixed (R5-7) |
| R3-7 picked row deleted | Still there (R5-18) |
| R4-5, R4-6 "still missing" | Still there (R5-11, R5-3) |
| R4-10 date written two ways | No longer asks the office, but tells the manager the rows disagree |
| R3-3 email file name with a double quote or accents | Still there |
| R3-9 "0 days" on the card | No longer reachable: the card is hidden |
| R3-10 one person with 36+ applications overflows a PDF page | Still there |
| N8 job "TBD", N10 "Hi Jr.,", D19 `sep=,` | Still there |
| N9, R3-11 12,000-row speed | Now under 0.9 s per step on the normal file |
| N6 missing middle value; round 4 join cases | Fixed |

**OUTDATED TESTS** (decision 64, unless stated), all in `out/old-*.txt`:
- **Acceptance** 31 of 45 (was 38): newly failing A-01, A-02, A-03, R-02, R-10, E-15, E-27.
- **Probes** 77 and 78 of 82: FN-04, DT-20, DT-22, OV-02.
- **Attack** 33 of 42: D-03, D-08.
- **Round 4 core:** DR-03 to DR-06.
- **Count checks:** C-04.
- **Export:** X-03, X-30. X-04 doesn't know the new wording "no clear status date".

I checked each one: none is a regression.

## 6. Not run

- `done.md` criteria 1, 7 and 8.
- The real folder window, its permission message, and whether Chrome remembers the folder when the page is opened from disk.
- A real email: Gmail, Outlook or Apple Mail, and the Gmail guide on a real screen.
- The PDF open in another program while saving.
- Edge, Firefox, Safari, a Mac, a screen reader.
- The 4× slower computer timing (R3-8).
- The live page: it still has §42.

**Privacy, checked on this computer only:** your email address is in none of the 20 commits of your local copy of the published branch, and not in the submission zip. It *is* in two leftover Git references on this computer: the backup `refs/original/refs/heads/master`, and one tool checkpoint under `refs/codex`. CHANGELOG §38 says the backup is kept outside the repository. A normal push doesn't send these, but `git push --mirror` would. I can't rule out copies elsewhere.

## 7. Questions for you

1. **Rejected, Hired or Withdrawn, then a newer active row.** Today the old finished row wins, and the person is in no email.
   - (a) Keep it. (b) **The newer active row wins, with a note to the manager.** (c) Hold it for the office.
   - I recommend (b): a person who re-applied is exactly who this tool must not miss. For the same day (Iris Tan), or a finished row with no date, I recommend (c).
2. **Clashing rows with two managers.** Who gets the candidate?
   - (a) The furthest row's manager (today). (b) The newest row's manager. (c) **Ask the office.**
   - I recommend (c): it is rare, and a wrong guess tells the wrong person while the right one hears nothing.
3. **The same person twice in one email** when their email is missing (Bea Lake).
   - (a) Accept it. (b) **Ask the office for the email only when two rows share a name and job.** (c) Ask for every missing email first, as in §37.
   - I recommend (b): it fixes the problem without bringing the long list back.
4. **On track, but stuck only because an email, name or score is missing.**
   - (a) Keep. (b) **Leave them under "On track" and ask for the detail there.**
   - I recommend (b), except for a missing status or date, where nobody can tell.
5. **"You have completed the process"** shows when all emails are marked as sent, even if stuck candidates have no manager or a row still needs the office. The red bar shows only for the first.
   - (a) Keep. (b) **Say "Emails done, but 1 candidate is in no email".**
   - I recommend (b).

Round 4's four questions are also still open ([DECISION-LOG.md](../../docs/DECISION-LOG.md), section H).

## 8. The second QA's report, compared with mine

We tested the same build separately.

| Second QA | My view |
|---|---|
| F1 one pick assigns the whole job (High) | **Confirmed. I missed it.** Now R5-17 |
| F2 marked complete after a failure (High) | Same as R5-2. I rate it Medium, because a message or the guide does mention the failure |
| F3 office-only rows hidden after skipping (High) | Same as R5-3; I rate it Medium. They also say Hal Ito should not be named in Dana's "Also checking" line. Decision 11 asks for that line, so I don't count it as a fault |
| F4 typed answers lost | Same as R5-4 |
| F5 deleted pick (High) | Same as R5-18; I raised mine from Low to Medium |
| F6 every row deleted | Same as R5-8 |
| F7 "Left to the hiring manager" with no manager | Confirmed (section 4) |
| F8 typo Undo | Same as R5-9 |
| `done.md` 5: they say PASS | I say **FAIL,** because of the out-of-date preview (R5-1), which their report doesn't have |
| Speed: 6,000 rows with boxes took 5.4 s | I tested 3,691 rows (2.0–2.7 s). Theirs is the harder test, so treat 5 s as the worst case in R5-16 |

Only in mine: R5-1, R5-5, R5-12, R5-13, R5-14. Anything both of us found separately is very likely solid.

## 9. Recommended fixes, in order

| # | Fix | Size | Risk if left | When |
|---|---|---|---|---|
| 1 | R5-17 one pick assigns only that candidate | Small | Candidates sent to a manager nobody chose, this week and every week after | **Before submission** |
| 2 | R5-1 preview always matches the email | Small | You approve one email and send another | **Before submission** |
| 3 | R5-2 mark as sent only when it worked | Medium | A manager is never told, and the screen says they were | **Before submission** |
| 4 | R5-3 and R5-11: name the rows that need the office, with a way back | Small–medium | A candidate drops out unseen | **Before submission** |
| 5 | R5-4 keep or warn about typed answers | Medium | Lost work; managers asked for details the office had typed | **Before submission** |
| 6 | R5-5 keep the list of answers after Continue | Small–medium | Answers that can't be checked or undone | **Before submission** |
| 7 | R5-6 and R5-18: say that managers differ; don't reverse a pick silently | Small | The wrong manager chases, or nobody does | **Before submission** |
| 8 | Questions 1 and 2, if you agree | Small–medium | Re-applicants are missed | **Before submission** |
| 9 | Refresh `evidence/test-output.txt` and `logs/` | Small | Criteria 9 and 10 look unmet | **Before submission** |
| 10 | R5-7, R5-8, R5-9, R5-10, R5-12 | Small each | Confusing in rare cases | If time allows |
| 11 | R5-13 to R5-16, older Lows, the leftover Git references | Small–medium | Low | Can wait |

After fixes 1 to 8, please have the window checked again. `npm test` doesn't cover it, so a passing run says nothing about these findings.

**For anyone who already used this build:** check ⚙ Settings, "Remembered job → manager", for rules you didn't mean to make (R5-17).

## Appendix: files and my own mistakes

| File | What |
|---|---|
| `reference.js`, `compare.js` | my own version of the rules, and the comparison with the tool |
| `r5-core.js` | core checks, called the way the page calls the tool |
| `browser/ui-a.js` to `ui-f.js`, `lib5.js` | browser checks for the 3-step window. Run one, e.g. `node qa/round5/browser/ui-b.js`, or one part of it: `ui-b.js B10` |
| `out/` | every output |
| `files/`, `browser/shots/` | test files and screenshots |
| `rerun/` | copies of older scripts |
| `second/` | the second QA's work, not mine |

Corrected before the final run:
- **Reference:** it ranked a blank newest status as a step backwards. I changed it to match the tool, and report the behaviour as R5-12.
- **A6-3** first passed because it looked for both names anywhere, not under "Still to check".
- **C15-3** expected one exact sentence; the screen says it differently.
- **B14-1** missed the Outlook web window because of how my script watches tabs. F2-1 checks it directly, and it opens correctly.
- **R5-17** is my biggest miss: my checks of that screen used either one unassigned candidate or the "remember" box unticked.
- **Leftovers:** four test downloads remain in `browser/downloads/`. They hold made-up data and can be deleted.
