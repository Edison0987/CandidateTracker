# Stuck Candidates

Upload the weekly applicant export from Discovered. The tool shows which candidates are stuck and writes one ready-to-send email per hiring manager.

It runs entirely on your computer, in your web browser. Nothing is uploaded anywhere, and there is nothing to install.

**Try it online:** <https://edison0987.github.io/CandidateTracker/>. This is the same page, hosted on GitHub Pages. The file you choose is still read only inside your browser: it is never sent to GitHub or anywhere else. Settings (managers, email addresses, rules) are saved in that browser, separately from a copy opened from your own computer. To try it without real data, use `data/sample.csv` from this repository.

**Source code:** <https://github.com/Edison0987/CandidateTracker>

---

## For the office manager: weekly use

**Setup (once):** put this folder somewhere you can find it, for example your Documents folder.

**Every Monday:**

1. Export last week's applicants from Discovered as a CSV file.
2. Open this folder and **double-click `index.html`**. It opens in your web browser. It was built and tested in Chrome; it should also work in Edge, Firefox and Safari, but only Chrome has been tested.
3. **Drag the CSV file onto the page**, or click **Choose file…**. An **upload log** window opens and lists, in a few short lines, what the tool found: how many candidates, duplicates removed, clashing details, missing dates or managers, and how many emails were drafted. Problems are marked **!** in amber. The last line says "Done. Every row is accounted for" only when that's true; if lines were run together by a stray quote mark it ends in amber, and if the line count doesn't add up it ends in red. It takes about 2½ seconds (independent QA measured up to about 4½ seconds for a 12,000-row file on a deliberately slowed-down computer). Click **Review Data** when you have read it. You can open it again any time from **Upload log** in the menu, or untick "Show this log every time" to skip it.
4. **Fill in missing details.** If any candidates are missing information, a **Fix missing details** window opens next. It has one screen per kind of missing detail, and each screen lists **all** the candidates in that group as a table with a box on every row:
   - **Missing emails & names** (step 1): candidates with no email address, an email that isn't one (`not-an-email`), or no name. Type the right email or name from Discovered, or tick **Keep as is** to put them in the email unchanged; a row with no name can also be removed (e.g. a test record). This comes first because the email is how the tool recognises a person: two rows for the same person and job with no email (such as "Bea Lake" twice) become one candidate once you give them the same email, before you answer anything else about them. If the rows disagree, they then show up under Clashing details. This report only, with undo. (If you type an email later, after answering other steps, each answer still stays with the row it was given for.)
   - **Clashing details:** some candidates have two rows for the same job that disagree (for example "Offer Sent" on 24 Nov, then "New candidate" on 30 Nov, or two statuses on the same day). Each row is shown as an option; pick the one that is right, or leave it on "Skip for now". The hiring manager's email then notes "2 records found; using …" under that candidate.
   - **Multiple applications for the same candidate:** one table, grouped by person, with every line of the file in columns (line, job, status, status date, manager, score) and a **Keep / Delete** switch on each row. People with something to look at come first, and each person's heading says "looks fine", "N to check" or "N suggested for deletion". A short note appears under a row only when there is something to say:
     - **suggested: delete:** an exact copy of another row, or a row you did *not* pick under "Clashing details".
     - **your choice:** the row you picked.
     - **check:** rows that disagree with no pick yet, older rows, or a shared email.
     - Rows for different jobs have no note, because they are normal.

     **Only show possible errors** narrows the list, and **Delete all suggested** sets every suggested row to Delete in one click. Nothing is deleted until you click Save. A deleted row is left out of this report only (the export file is not changed); it is still counted and listed as "removed by you" with an **undo** on the report page.
   - **Missing status:** choose a status on each row.
   - **Missing status dates:** pick a date on each row.
   - **Missing scores** (Assessment Completed but no score): type a score on each row. If you can't find one, choose **Score not found**: the candidate is judged as usual and the manager's email says "Score not found in Discovered". If the assessment should be taken again, choose **Retake needed**: the candidate goes on the manager's list straight away with the next step "Arrange a retake". Either choice can have a short reason (e.g. "test crashed"), which is shown in the email.
   - **No managers assigned:** rows are grouped by job. Use **Set all to** to give every candidate for that job the same manager in one go (or **+ Add a new manager…**), change any single row if needed, and add the managers' email addresses underneath. Leave "remember for future [job] candidates" ticked and next week's export is assigned automatically. Candidates already given a manager by one of your saved rules are still listed here, pre-filled and marked "from your saved rule", so you can check or change them. (Saved rules are listed, and can be removed, under **⚙ Settings** → "Remembered job → manager".)
   - **No manager email** (last screen): every hiring manager in the file, plus any you assigned, with how many candidates they have this week. Each row shows whether their email address is **saved** or **not saved**. Type a missing address, or change a saved one, and it is remembered for next week. Tick **Only show missing addresses** to see just the gaps. A wrong address (e.g. no "@") turns red and is not saved. A missing address never holds the lists back; that manager's email can still be copied.
   - **Needs your attention** (step 9): everyone the tool still can't judge safely, with what is wrong and a **next step for you**. Dates can be corrected right here:
     - a date in the future, or more than a year old: type the right date (for an old date you can also tick **Date is correct**, and the candidate is judged on it);
     - a date that could be read two ways (05/11/2026 = 5 Nov or 11 May), in a file that doesn't show which way it writes dates: click the right reading (or type the date). Once you've checked one in Discovered, **Fill all blank dates: month-first (US) / day-first (UK)** fills the rest in one click;
     - a **score below 0 or above 100** (such as 101): type the right score from Discovered, or tick **Keep as is**;
     - an **unknown status** (a typo such as "Assessment completedd", or one the tool doesn't know, such as "On Hold"): click **Did you mean Assessment Completed?** or pick the right status from the list, and the spelling is remembered for next week. Or choose **Keep "On Hold" as a new status**, give it a day limit and a next step, and it is judged like the others from then on. Both are listed, and can be removed, in **⚙ Settings**;
     - a **damaged row** with too many or too few values (usually an unquoted comma, e.g. a manager written "Dana, Wu"): click **Edit this row**. The boxes are filled in with the tool's best guess; check them against Discovered and save. This report only, with undo under "Details you filled in";
     - a row really run together by a stray quote mark still has to be fixed in the file.

     After saving, **← Back** shows the same rows marked **fixed ✓**, with what was wrong and your answers, so you can change them. Clearing an answer (a blank date, "leave for now", or "Cancel edit") undoes it.

     These candidates stay out of the managers' emails until they are fixed (the email only says their record is being checked).
   - **Summary**, then **Send emails** (step 10): the summary starts with the same boxes as the top of the page (rows read, applications, stuck, need your attention, no manager assigned, on track, finished) and the line-count check, already counting your changes; then **Each hiring manager: from the file to the email**, one line per manager: rows in the file − removed by you − combined (extra rows for the same person and job) ± moved to or from another manager = finished + being checked + on track + stuck, where "stuck" is the number in that manager's email (so you can see why, say, 42 rows in the file became 35 in the email); then a table of every change, with each candidate's hiring manager as written in the file and **Show rows for [manager]** to see one manager's rows (clicking a name in the count table does the same; rows the tool combined by itself are listed too); **Next: send the emails →** creates the lists and walks through the managers **one at a time**. Each screen shows who it goes to, the subject and a preview of the email, with the same **Send with…** button as on the page (see "Emails to send" below). Clicking Send marks that manager **Sent ✓** (the tool can't see your email app, so **undo** removes the mark if you didn't send it). **Next manager →** moves on; the row of names at the top jumps to anyone. A manager with no address saved shows **Add it in step 7**, which goes back to that screen and then returns here. Under the preview, **From the file to this email** gives that manager's count in one line (e.g. "42 rows in the file − 2 combined − 6 finished = 34 stuck in this email"); click it to see every row of theirs that is *not* in the stuck list, grouped under the same headings as the count (Combined, Finished, Being checked…, each with how many), with its row number as in Excel or Google Sheets and why (removed by you, combined into row N, moved to another manager, finished, being checked, on track, or added to them by you), to check against the raw file. Managers with nobody stuck still get their on-track list. Managers whose candidates are all finished (for example all Rejected) get no email this week, as step 7 says, but they are still shown in the row of names, marked "–", with their list and "no email needed", so you know. The last screen, **All done**, lists who was sent and who wasn't, with **Open** to go back to any of them. Sent marks are for this report only; they also show on the page next to each email and in the menu.

   Fill in what you know and **leave a row blank to skip it**, then click **Save and continue**. **← Back** returns to the previous screen with your entries kept. If something is wrong (for example a date after the report date) the row turns red and nothing is saved until you fix or clear it. The managers' lists are only created when you click **Next: send the emails →** on the summary (or **Skip everything left and go to the emails**, or **Skip and create the lists anyway** on the page). **Finish later** closes the window, and you can carry on from **Fix missing details** in the menu. What you type is used for this report only: the export file is never changed, every candidate you filled in is marked, and you can **undo** any correction under "Details you filled in".
5. **Check the report date** in the blue bar. Days are counted up to this date, and it starts as today. If you're working from an older export, change it to the day you exported.
6. Work down the page, or jump around using the **menu on the left** (on a phone or narrow window, tap **☰ Menu**). To get more room, click **Hide menu** at the top left; click **☰ Show menu** (same place) to bring it back. The page remembers your choice. It shows how many candidates are in each part and has a link to each manager's email:
   - **No managers assigned:** choose who should get these candidates. Pick **+ Add a new manager…** if the person isn't in the list. Leave "remember" ticked and next week those candidates are assigned automatically.
   - **Needs your attention:** the tool couldn't safely decide about these candidates, for example because the date is missing, could be read two ways or is in the future, or the record went backwards. Each row says what is wrong and gives a **next step for you**. Most can be fixed in Fix missing details: rows that went backwards in step 1 (Clashing details), and dates, unknown statuses, damaged rows and missing or broken details in step 8. A row run together by a stray quote mark still has to be fixed in the file. They don't go into the emails' main lists until fixed.
   - **Emails to send:** type each manager's email address the first time (it is remembered). Each email is a short table with one row per candidate, **most overdue first** ("overdue" = days past that status's limit). It shows the **Status date** (from the export, or the date you typed in, marked with * and a one-line footnote), the **Total wait time** (days since that status date, so you can check it by hand), and the next step. Below it, a smaller **On track** table lists that manager's candidates who are moving normally, with how many days are left before each would count as overdue (least time left first), so nothing comes as a surprise next week. The table is sent as a **picture** (so it looks the same in every email app), with the full list as a **PDF**. To send:
     - **Send them one by one** (above the emails) opens the Send emails step of the fix window at the first manager not yet sent.
     - Click **Send email…** and pick your email app. Tick "Remember my choice" and from then on the button says, e.g., **Send with Gmail** and goes straight there; **change** picks another.
       - **Gmail** or **Outlook on the web:** a new message opens in a window on the **left** of the screen, with the address and subject filled in. The email (greeting and table picture) is already copied and the PDF has just been downloaded. The steps show on the **right**, with small pictures: 1 click in the message, 2 paste: **Ctrl+V** on Windows, **⌘ Cmd+V** on a Mac, or right-click → Paste (both keys are always shown, since the tool can't tell which computer you use), 3 click the paperclip and pick the PDF from **Downloads** (its name is shown), 4 press Send in Gmail. **Copy the email again** and **Show Gmail again** help if something went wrong; tick "Don't show these steps again" once you know them. (A web page can't put anything on Gmail's own page, and a link can't carry a picture or a file, so these steps can't be skipped without connecting to the Google account.)
       - **Outlook (desktop app)** or **Apple Mail:** a ready email is downloaded; opening it shows a new message with the table and the PDF already attached. A one-time tip explains how to make Chrome open these files automatically (right-click the download → "Always open files of this type"), so after that one click is enough.
     - **Copy email** and **Download PDF** do the same steps by hand.
     - **Copy as text** gives the older version with a text table instead of a picture, for email apps that block pictures. **Copy subject** copies the subject line.
     - The picture shows up to the 40 most overdue candidates; when there are more, it says so and the PDF has everyone.
     - **Names with unusual letters:** the picture always shows names exactly. The PDF prints Western European letters exactly (including Š, Ž and Œ) but writes some others without their accent (Łukasz as Lukasz), and Chinese characters or emoji as "?". When that happens, the PDF says so at the top, and the page's message names the affected candidates.

Nothing is ever sent automatically.

### What counts as "stuck"

A candidate is stuck when they have been in the same status for **more than**:

| Status | Stuck after more than | Suggested next step |
|---|---|---|
| Assessment Completed | 2 days | Review results and call the candidate |
| Interview Requested | 3 days | Check an interview was booked; remind if not |
| New candidate | 7 days | Review the application |
| Send Assessment | 7 days | Check the invite was sent; follow up |
| Interview Scheduled | 7 days | Check the interview date; if it has passed, record the outcome |
| Offer Sent | 7 days | Follow up on the candidate's decision |
| Rejected, Hired, Withdrawn (and any you add in Settings) | never | (finished, not followed up) |

You can change these numbers in **Settings**: click **⚙ Settings** at the bottom of the menu on the left. Manager email addresses, your saved job → manager rules (under "Remembered job → manager", with a **forget** link), statuses you added (marked "added by you", with **remove**), remembered status spellings and the email sign-off are there too. Click **← Back to report** to return.

"Exactly 7 days" is **not** stuck; 8 days is.

The export doesn't show calls or interview dates. So "stuck" means *the record hasn't moved*, which is a prompt to check, not proof that nobody called.

### What the tool tells you about messy files

- **Missing hiring manager:** listed in its own section until you assign someone. Your choice never changes the export file.
- **Missing, unreadable or future date, or a date more than a year old** (such as a system default like 1/1/1970): goes to "Needs your attention", where you can type the right date. The tool never guesses a number of days.
- **Different date formats:** `2026-11-12`, `11/12/2026`, `12 Nov 2026` and `Nov 12, 2026` all work. Dates with slashes are read month-first (US style), and the tool checks the whole file:
  - The **majority** decides: if more dates only work month-first (like `11/25/2026`) than day-first, the file is read month-first (US style); if at least 3 dates only work day-first (like `25/11/2026`) and they are the majority, it is read day-first (UK style). Dates with a time (`25/11/2026 14:00`) count too. Dates that could be read either way (like `11/12/2026`) follow the majority, with a note on the candidate when the file also has dates written the other way.
  - With **no majority** (a tie, only 1 or 2 day-first dates, or no date that shows the format at all), dates that could be read either way are **not guessed**: they go to "Needs your attention", where you click the right reading.
  - A file that is all one style is simply read that way (a day-first file says so, and marks dates that could have been read either way).
  - A date that can only be one date is always read that way: `27/11/2026` is 27 Nov 2026 (there is no month 27), with a note on the candidate.
- **Duplicate rows:** identical rows for the same person and job are merged, and the page says so.
- **People sharing an email:** rows are only treated as the same application when the email, job **and name** all match. Two different people on one family email (or on `n/a`) are kept separate and flagged "check they really are different candidates".
- **Placeholders:** values such as `N/A`, `TBD`, `-`, `none` or `Unassigned` are treated as blank (no manager, no email), never as a real person. The page says how many it found.
- **Missing or broken details:** a candidate with no email address, an email that isn't one (`not-an-email`), no name, or a score below 0 or above 100 goes to "Needs your attention" and stays out of the emails until you type the right value or tick **Keep as is** (email and name in step 1 of Fix missing details, the score in "Needs your attention"). Finished candidates (rejected, hired...) are not checked.
- **Capital letters:** when the same manager, job or name is written in different ways ("chris morgan" / "Chris Morgan", "plumber" / "Plumber"), the properly capitalised one is shown, so the email says "Hi Chris,".
- **Damaged rows:** a row with too many values (usually an unquoted comma, e.g. `Smith, Joe`) or missing required values goes to "Needs your attention", where you can correct its values (Edit this row). Until then its hiring manager is not trusted, so a shifted column can never create a fake manager.
- **Line breaks inside a value** (typed with Alt+Enter, e.g. a name on two lines): if the row is otherwise sound (the quote is closed and it has one value per column), the line break is read as a space and the page notes it.
- **Extra empty value at the end of every row:** some exports end each row with a comma that the column headings don't have. When nearly every row does this, the empty values are ignored and the page says so. A row with even more values than that (an unquoted comma in a name) still goes to review.
- **Quote marks:** a quote inside a name (`Pipe 5" Guy`) is just text. A value in quotes that runs over two lines, such as a note typed with Alt+Enter in Excel, is read as part of its row and counted in the line check. A quote that opens and never closes can run several lines together; the tool counts those lines, warns you, and sends that row to review.
- **Finished statuses:** Rejected, Hired and Withdrawn count as finished (never stuck). You can add others, such as "On Hold", in **⚙ Settings**. Any other unknown status goes to "Needs your attention", where you can change it to a known status (the spelling is remembered) or keep it as a new status with its own day limit.
- **Files saved by Excel on Windows** (not UTF-8) are read correctly, so names like José keep their accents.
- **Same person, two jobs:** each job is checked separately. The email names the other job, who manages it and where it stands, e.g. "Also applied for Office Assistant (Dana Wu · Assessment Completed, 5 days)", so managers can coordinate.
- **Multiple applications or rows section:** everyone who appears on more than one row (several jobs, duplicated rows, or rows that disagree) is listed together, with each application, its status, manager and what the tool did with its rows. Where rows disagree, **Pick the correct details** opens the fix window at that screen; a choice can be undone. **Review or delete rows** opens the Multiple applications step of the fix window. Deleted rows stay in the section, marked "removed by you", with an undo.
- **Two different rows for the same person and job:** if the later one is a later step, it is used. If the status went *backwards* (e.g. Offer Sent, then New candidate) or the dates don't show which row is current, the candidate goes to "Needs your attention".
- **Columns in a different order, or extra columns:** fine. Columns are found by their heading, and unknown columns are listed as ignored.
- **Missing column:** if Candidate Name, Status or Status Date is missing, the page says exactly which one.
- **Empty file / headings only:** you get a clear message instead of an error.
- **Big files:** 12,000 rows take well under a second to process. In the Fix missing details window, every candidate is listed (nothing is cut off). A **Find a candidate** box narrows long tables, and **Fill blank rows** puts the same date or status into every blank visible row at once.

Under the summary boxes, the page always shows a line like *"Every line of the file is accounted for: 47 lines → 47 candidate rows → 44 applications…"*. It is checked against the actual lines in the file, so if a stray quote mark runs lines together, the line says so in amber. Extra lines inside a quoted value (such as a note over two lines) are counted too, and named as such.

### Where your settings are kept

Manager email addresses, remembered job → manager choices and changed thresholds are saved **in this browser on this computer**. If you switch computer or browser, or clear browsing data, you'll need to type them again.

---

## For reviewers: running and checking it

**Requirements:** a modern browser. To run the automated tests you also need [Node.js](https://nodejs.org) 18 or newer. There are no packages to install.

```
# open the tool
index.html                     (double-click it, or open it from the browser's File menu)

# run the automated tests (84 tests in 5 files, about 1 second)
npm test                       (or: node --test tests/core.test.js tests/qa-regressions.test.js tests/export.test.js tests/qa-round3-fixes.test.js tests/attention.test.js)

# make a large test file (data/large-12000.csv) to try in the page
node tests/make-large-file.js 12000
```

The sample export is `data/sample.csv`. To see the same numbers as the tests and screenshots, set the report date to **1 Dec 2026**.

### Files

| Path | What it is |
|---|---|
| `index.html` | The page the office manager opens |
| `src/core.js` | All the rules: CSV reading, column matching, dates, duplicates, "stuck" decisions, email text. No browser code, so it is tested directly |
| `src/app.js` | Page behaviour: file upload, settings, manager assignment, copy/download |
| `tests/core.test.js` | Automated tests (sample, messy file, edge cases, 12,000 rows) |
| `tests/attention.test.js` | Tests for the later changes: the date rule (majority, dates read either way), "Needs your attention" answers (picked dates, "date is correct", remembered spellings, new statuses, corrected rows, typed-in emails, names and scores), line breaks in a name, capital letters, managers with only finished candidates, and the per-manager counts |
| `tests/fixtures/` | Test files: messy, empty, header-only, missing column, semicolon, plus the QA cases: `stray-quote.csv`, `day-first.csv`, `windows-1252.csv`, `qa-mix.csv` (placeholders, shared email, comma in a name, 1970 date, Hired/Withdrawn/On Hold) |
| `tests/qa-regressions.test.js` | One test per finding from the independent QA review |
| `src/export.js` | The email picture, the PDF and the ready email file |
| `tests/export.test.js` | Tests for the PDF, the picture's 40-row limit and the ready email file |
| `tests/qa-round3-fixes.test.js` | Tests for the five fixes from QA round 3 (written by the QA agent) |
| `qa/` | The independent QA agent's test plans, scripts, results and reports (rounds 1–3) |
| `docs/` | Submission notes: known limitations, decision log (who decided what, and why), submission checklist, draft note, and the hand-off used for QA round 3 |
| `logs/` | The raw, unedited agent session logs (development, QA and documentation agents) |
| `tests/make-large-file.js` | Generates large fake exports |
| `evidence/` | Test output and screenshots of the page running on each test file |
| `rules.md`, `done.md` | The definition of "stuck" and of "done", written **before** building |
| `decisions.md` | What changed from those, and why, after looking at the data |
| `CHANGELOG.md` | Every change in the order it was made, with how each was checked |

### Evidence

`evidence/test-output.txt` is the full test run. The screenshots were taken by loading the real `index.html` in headless Chrome and dropping each file onto it. The `JS ERRORS: []` line at the top of each screenshot was added by the test harness and confirms the page threw no errors.

**Older screenshots:** each picture shows the page as it was on the day it was taken (the "Taken" column), and the page kept changing after that. Pictures taken before **13 Dec, about 11:00** show the old names "Needs a human check" (now **Needs your attention**) and "No hiring manager" (now **No managers assigned**), and Send emails as step 8 (now step 9). Pictures taken before **12 Dec, 20:04** also show the old step names, such as "Rows that disagree" (now **Clashing details**). They are kept as a record of each change; the CHANGELOG section in brackets says what changed.

| Screenshot | Taken | Shows |
|---|---|---|
| `sample.png` | 12 Dec 00:17 | Sample export, report date 1 Dec 2026 (§2) |
| `assign.png` | 12 Dec 00:17 | After adding a new manager, assigning all Electrician candidates with "remember", and entering an email address (§2) |
| `messy.png` | 12 Dec 00:17 | Messy file: reordered and extra columns, bad dates, unknown status, duplicates, short and long rows (§2) |
| `empty.png`, `missing.png` | 12 Dec 00:17 | Empty file and missing-column messages (§2) |
| `large.png` | 12 Dec 00:17 | 12,000-row file (§2) |
| `sidebar.png`, `sidebar-mobile.png`, `sidebar-hidden.png` | 12 Dec 00:26–00:30 | The left-hand menu on a laptop screen, on a narrow screen, and hidden (§3) |
| `upload-log-running.png`, `upload-log-finished.png`, `upload-log-error.png` | 12 Dec 13:19 | The first upload log while it plays, when finished, and for a file missing a column (§4) |
| `fix-gate.png`, `fix-date.png`, `fix-status.png`, `fix-manager.png`, `fix-summary.png`, `fix-manager-rule.png` | 12 Dec 13:41–14:00 | The first Fix missing details window: the notice that holds the lists back, the dates table (with one row flagged), the status table, the managers table grouped by job, the summary, and a saved rule's rows (§5) |
| `settings.png` | 12 Dec 14:06 | The Settings screen, opened from the menu (§5) |
| `fix-conflict.png` | 12 Dec 15:25 | The "Rows that disagree" screen, now called **Clashing details**: pick which row is right (§7) |
| `email-preview.png` | 12 Dec 15:35 | An email to a hiring manager: stuck candidates (most overdue first), then an on-track table (least time left first) (§8) |
| `qa-stray-quote.png` | 12 Dec 17:35 | A file with a stray quote mark: the line count and warning (§9) |
| `qa-fix-tools.png` | 12 Dec 17:35 | 12,000-row file: the find box and "fill blank rows" in the Fix missing details window (§9) |
| `qa-finished-statuses.png` | 12 Dec 17:35 | Settings: finished statuses (Rejected, Hired, Withdrawn, plus your own) (§9) |
| `qa-probes-after-fixes.txt`, `large-file-timings.txt` | 12 Dec 17:35 | The QA probe results after the round 1 fixes (81 of 82; see §9), and real timings for the 12,000-row file in the browser |
| `multi-rows.png` | 12 Dec 18:02 | The "Multiple applications or rows" section on the sample (§10) |
| `manager-emails-step.png` | 12 Dec 19:35 | The hiring manager email addresses screen: Dana Wu saved, Mike Torres not saved yet (§13) |
| `multi-rows-review-step.png` | 12 Dec 19:50 | The Multiple applications step of the fix window: every row per person, possible errors marked, Keep / Delete with Rosa Lopez's line 6 picked: line 6 is "your choice", line 48 and Hana Lee's copy (line 47) are "suggested: delete" (§14) |
| `step-names.png` | 12 Dec 20:04 | The plain step names on the fix window's step buttons (§15) |
| `upload-log.png` | 12 Dec 20:11 | The faster, plainer upload log with the **Review Data** button (§16) |
| `email-status-date.png` | 12 Dec 20:21 | The email's Status date and Total wait time columns, and the footnote for a typed-in date (§17) |
| `fix-summary-table.png` | 12 Dec 21:17 | The summary of changes as a table (§18) |
| `missing-scores-retake.png` | 12 Dec 21:24 | Missing scores: "Score not found" and "Retake needed", with a reason (§19) |
| `email-image-version.png`, `followup-pdf.png`, `followup-list-dana-wu.pdf` | 12 Dec 21:46–21:47 | The email with the table as a picture, and the PDF attached to it (§21) |
| `send-with-menu.png` | 12 Dec 22:18 | The "Send with…" menu: Gmail, Outlook on the web, Outlook desktop, Apple Mail (§22) |
| `send-emails-step.png` | 13 Dec 00:10 | The Send emails step (then step 8, now step 9): one manager at a time, marked Sent ✓ after Send with Gmail (§23) |
| `fix-summary-dashboard.png` | 13 Dec 01:34 | The fix-window summary: this week's result boxes (with the changes counted in) above the table of changes (§24) |
| `needs-attention-step.png` | 13 Dec 10:57 | Fix window step 8: dates to pick or correct, and next steps (from `tests/fixtures/attention.csv`) (§27) |
| `finished-manager-card.png` | 13 Dec 10:58 | A manager whose candidates are all finished: no email, but shown on the page (§27) |
| `fix-status-and-row.png` | 13 Dec 11:17 | Step 8: an unknown status kept as a new status, a damaged row being corrected, and "Did you mean…?" for a typo (§28) |
| `gmail-guide.png` | 13 Dec 12:04 | The steps shown on the right while Gmail is open on the left, with both Ctrl + V and ⌘ + V (§27, §29) |
| `needs-attention-back.png` | 13 Dec 12:27 | Step 8 after saving and going back: fixed rows marked ✓, with the answers still there to change (§30) |
| `summary-per-manager.png` | 13 Dec 15:51 | The summary's per-manager count (file → removed → combined → moved → finished / being checked / on track / stuck) and the hiring-manager column with the manager filter (§31) |
| `send-step-per-manager.png` | 13 Dec 21:21 | The Send emails step with "From the file to this email" opened: the manager's count and each row not in the stuck list, with its spreadsheet row number and why (§33) |
| `needs-attention-details.png` | 13 Dec 22:36 | Step 8 on the product owner's messy file: a broken email, a score of 101 and a missing email, each with a box to type the right value or "Keep as is" (§34) |
| `fix-step1-details.png` | 13 Dec, evening | Fix missing details, step 1 "Missing emails & names" on the product owner's messy file: the nameless row, a broken email and Bea Lake's missing email, each with a box, "Keep as is" and (no name) "Remove this row"; the steps numbered 1 to 10 (§37) |
