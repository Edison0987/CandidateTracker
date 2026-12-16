# Pulse

Upload the weekly applicant export from Discovered. Pulse shows which candidates are stuck and writes one ready-to-send email per hiring manager.

It runs in your web browser. The file you choose is never uploaded, and there is nothing to install.

**Open the tool:** <https://edison0987.github.io/Pulse/> (hosted on GitHub Pages). The file you choose is read only inside your browser: it is never sent to GitHub or anywhere else. Settings (managers, email addresses, rules) are saved in that browser. To try it without real data, use one of the [test files](#test-files).

**The name:** this tool was called *Stuck Candidates* until 15 Dec 2026. The older screenshots and recordings, the session logs, the QA reports and the earlier change notes still show that name. A "stuck" candidate still means one who has waited too long.

**Source code:** <https://github.com/Edison0987/Pulse>

**Reviewers:** [HOW-TO-RUN.md](HOW-TO-RUN.md) is a one-page guide to running the tool and the tests. The same guide with a screenshot of every screen is in Word: [docs/How-to-run-Pulse.docx](docs/How-to-run-Pulse.docx).

---

## For the office manager: weekly use

**Setup (once):** bookmark <https://edison0987.github.io/Pulse/> in your browser.

**Every Monday:**

1. Export last week's applicants from Discovered as a CSV file.
2. **Open the tool** from your bookmark. It was built and tested in Chrome on Windows. The product owner also ran Pulse by hand in Chrome on **Windows** and on a **MacBook** (16 Dec), and an **earlier version** in **Microsoft Edge on Windows** (14 Dec, before the 3-step window); see [Evidence](#evidence). Firefox and Safari have not been tested.
3. **Drag the CSV file onto the page**, or click **Choose file…**. The page itself only has the upload area and the report date (step 4); everything else happens in a window. First an **upload log** lists, in a few short lines, what the tool found: how many candidates, duplicates removed, missing dates or managers, and how many emails were drafted. Problems are marked **!** in amber. The last line says "Done. Every row is accounted for" only when that's true; if lines were run together by a stray quote mark it ends in amber, and if the line count doesn't add up it ends in red. Click **Review Data** when you have read it. (Untick "Show this log every time I upload a file" to skip it.)
4. **Check the report date.** Days are counted up to this date, and it starts as today. It is shown under the upload area and again at the top of every screen of the window, with **Change** and **Use today**; changing it in one place changes it everywhere and recounts at once. If you're working from an older export, change it to the day you exported. A warning shows when the newest status date in the file is more than 7 days before the report date, or when an early date puts many status dates in the future.
5. **Work through the window.** After every upload the tool can read, the **Fix missing details** window opens. It has **3 steps plus a summary**, shown as buttons at the top; a step with nothing to do is skipped.
   - **1 Please check** opens with one line per kind of problem: no clear status date (blank, unreadable, could be read two ways, or after the report date), no status, a missing or broken email address, no name, a score that is not between 0 and 100, and a status date more than a year old. Each line says how many candidates and who, with two choices:
     - **Leave it to the hiring manager** (already picked): the manager's email asks for the missing detail under the name, for example "Please reply with the date they reached this status". A candidate with no usable date or status counts as **stuck**, because nobody can tell how long they have waited; one who is still within the time limit stays **on track**. The manager answers you by email; you then update Discovered.
     - **I'll fill it in now:** the next screen has a box for each of those candidates: a date, a status, an email, a name or a score, with **Keep as is** where the value may be right. The boxes are **grouped by what is missing**, each group with a title and a count, such as "No clear status date (11)"; click a title to fold the group. Groups with someone only you can fix come first, in red, marked **Needs you**. A candidate missing two things is in both groups. A box left blank is left to the hiring manager too. In the date group, **Same date for every blank box** fills them all at once, and dates that can be read two ways can be set together to **month-first (US)** or **day-first (UK)**. **Find a candidate** and **Only show rows I can fix** help with long lists.

     Not sure? Just click **Continue**. Some things only you can fix, and are always on the next screen: a status the tool doesn't know (**Did you mean …?**, pick one from the list, or add it as a new status), a damaged row (**Edit this row**), two rows with the same name and job but no valid email address (they may be one person: type the email, or tick **Keep as is**, on **each** row), and rows for one candidate that name **different hiring managers** (pick the right row). Those candidates stay out of the managers' lists until they are fixed; the email only says their record is being checked. (When the hiring manager is the question, no email mentions them at all.)
   - **2 Hiring managers:** first the candidates with no hiring manager, grouped by job. Use **Set all to** to give a whole job the same manager (or **+ Add a new manager…**); leave "remember" ticked and next week that job's candidates are assigned automatically. The job is remembered only when everyone in it gets the same manager. A candidate left on **skip** stays without a manager, next week too, even if the job is remembered, until you choose one (**⚙ Settings** shows how many are on skip, with **clear**). For a candidate with no valid email address, the choice counts for this file only. Below that, every hiring manager in the file with their email address, **saved** or **not saved**: type a missing one. Addresses are remembered in this browser.
   - **Summary ("Ready to create the lists"):** this week's numbers with your changes (rows read, applications, stuck, need your attention, no manager assigned, on track, finished) and the line-count check. If anyone has no hiring manager, a **red bar** says how many stuck candidates nobody will be told about, with **Choose a hiring manager**; it stays on the Send screens too. If some candidates still need you, a note names them, with **Fix them**. If you delete a row you had picked, the candidate stays out of every email until you click **That is right** next to what the remaining row says. Then **Each hiring manager: from the file to the email**, one line per manager: rows in the file − removed by you − combined ± moved = finished + being checked + on track + stuck. Then **What the tool assumed for you** (see below), with **Fill it in myself**, **Change**, **Undo** or **Add a score** on each line, and **Review or delete rows**, which opens every person with more than one row with a **Keep / Delete** switch on each row. Then **What you changed**: every answer, with **Show rows for [manager]**.
   - **3 Send emails:** click **Next: send the emails →** on the summary. One screen per hiring manager: who it goes to, the subject and a preview. Click **Send email…** (see "Sending" below). The manager is marked **Sent ✓** once the email is copied and the email window has opened; if either fails, a red note says so and nothing is marked. (The tool can't see whether you pressed Send in your email app, so **undo** removes the mark if you didn't.) **Next manager →** moves on, and the row of names at the top jumps to anyone. A manager with no address saved shows **Add it in step 2 (Hiring managers)**. Under the preview, **From the file to this email** gives that manager's count in one line; click it to see every row of theirs that is *not* in the stuck list, grouped by reason, with its row number as in Excel or Google Sheets. Managers whose candidates are all finished get no email, but are still listed, marked "–". If an email changes after you sent it (another report date, other candidates, a new sign-off), it shows **Changed since sent** and no longer counts: send it again, or click **The email I sent is fine**. A new address always needs a new send. The last screen lists who was sent and who wasn't. It says **You have completed the process** only when every email is sent, none has changed since, and no candidate is left out of the managers' lists; otherwise it says what is left. **Start again with a new file** clears this file and your answers (it asks first if an email isn't sent or has changed) and keeps your managers, addresses and settings.

   Fill in what you know, then click **Continue** or **Save and continue**. **← Back** returns to the previous screen with your entries kept. If something is wrong (for example a date after the report date) nothing is saved yet: Pulse takes you to the box, marks it red and says whose it is, for example "Finn Gray needs fixing. Date: after the report date." Fix it or clear it. **Skip everything left and go to the emails** (not on the first screen) jumps to the end. What you type is used for this report only: the export file is never changed.

   **Finish later** closes the window. A **Continue with [file name] →** button then appears under the upload area and opens the window where you left it, with your answers kept, including what you typed but had not saved yet. (Closing the window and uploading the file again starts over.)
6. **What the tool decides by itself** (to keep the steps short). Each of these is listed on the summary under **What the tool assumed for you**, together with the details left to the hiring manager. The email says so too, except for a corrected status typo and a candidate judged finished, who is in no email:
   - **Rows that disagree** (the same candidate and job on two rows, such as "Offer Sent" on 24 Nov, then "New candidate" on 30 Nov): the **furthest-along status** is used, then the latest date. The manager's email says, for example, "2 records found that disagree; using the furthest step, Offer Sent (24 Nov 2026). Please check". **Change** opens **Clashing details**, where you can pick the right row, let the tool decide, or **Hold back until I check** (the candidate then goes to Please check). Someone who was rejected, hired or withdrawn and has a **later** row for the same job is active again: the later row is used, and the manager is told. A finished row with the same date or a later one still wins. Rows that name **different hiring managers** are never guessed: you pick, in Please check.
   - **A status one or two letters off a known one** ("Assessment completedd"): read as that status, with a note. Only close matches are corrected; "Fired", "Selected" or "On Hold" are still asked about. **Undo** sends it back to Please check.
   - **Assessment Completed with no score:** judged as usual, and the email says "No score on file". **Add a score** opens **Missing scores**, where you can type the score, or choose **Score not found** or **Retake needed** (which puts the candidate on the manager's list with the next step "Arrange a retake").

   Not guessed: a number of days when the date is missing, missing emails and names, dates that could be read two ways when the file doesn't show which way it writes them, dates over a year old, a manager taken from other candidates for the same job, and which of two hiring managers gets a candidate.
7. **The tour.** A guided tour starts every time the page is opened (6 steps, or 7 when there is something to fill in): the upload area, **Review Data** on the upload log, then inside the window Please check, Hiring managers, the summary and Send emails. On the longer screens, a card beside the window explains each further section as you scroll to it or click **Next**, and the last card points at the button to the next screen. **Skip tour** (or Esc) ends it until the page is next opened. **Take the tour** at the top right starts it again, and **⚙ Settings → Guide** switches off the automatic start.

**Sending.** Each email is a short table with one row per candidate, **most overdue first** ("overdue" = days past that status's limit). Candidates with no usable date come after everyone whose days are known. The table shows the **Status date** (from the export, or the date you typed in, marked with * and a one-line footnote; "No date on file" or "Check date: …" when there is no usable date, with the wait time and overdue days "unknown"), the **Total wait time** (days since that status date, so you can check it by hand), and the next step. Below it, a smaller **On track** table lists that manager's candidates who are moving normally, with how many days are left before each would count as overdue. The table is sent as a **picture** (so it looks the same in every email app), with the full list as a **PDF**. **Send email…** asks which email app you use; tick "Remember my choice" and from then on the button says, e.g., **Send with Gmail** and goes straight there; **change** picks another.

- **Gmail** or **Outlook on the web:** a new message opens in a window on the **left** of the screen, with the address and subject filled in. The email (greeting and table picture) is already copied and the PDF has just been downloaded. The steps show on the **right**, with small pictures: 1 click in the message, 2 paste: **Ctrl+V** on Windows, **⌘ Cmd+V** on a Mac, or right-click → Paste (both keys are always shown, since the tool can't tell which computer you use), 3 click the paperclip and pick the PDF from **Downloads** or your chosen folder (its name is shown), 4 press Send in Gmail. **Copy the email again** and **Show Gmail again** help if something went wrong; tick "Don't show these steps again" once you know them. (A web page can't put anything on Gmail's own page, and a link can't carry a picture or a file, so these steps can't be skipped without connecting to the Google account.)
- **Outlook (desktop app)** or **Apple Mail:** a ready email is downloaded; opening it shows a new message with the table and the PDF already attached. A one-time tip explains how to make Chrome open these files automatically (right-click the download → "Always open files of this type"), so after that one click is enough.
- **No email account (save it)** and **Copy the email + PDF** need nothing to sign in to. The first saves the ready email (table and PDF inside) and the PDF to your chosen folder, or Downloads, to open in an email app later. The second copies the email and saves the PDF, so you can paste it (Ctrl+V or ⌘V) into any email, on this computer or another. The manager is marked "Saved to Downloads" or "Copied" (§40).
- The picture shows up to the 40 most overdue candidates; when there are more, it says so and the PDF has everyone.
- **Names with unusual letters:** the picture always shows names exactly. The PDF prints Western European letters exactly (including Š, Ž and Œ) but writes some others without their accent (Łukasz as Lukasz), and Chinese characters or emoji as "?". When that happens, the PDF says so at the top, and the page's message names the affected candidates.

**Where the PDFs go.** The first time a PDF is saved, the tool asks you to choose a folder: click **Choose a folder…**, make a new folder called **Pulse** inside Downloads, and select it. After that the PDFs (and the email files of "No email account (save it)") go there, and saving the same manager and date again replaces the old file. **Use Downloads instead** keeps everything in Downloads, and **⚙ Settings → Folder for the PDFs** changes it later. The ready emails for Outlook (desktop app) and Apple Mail always go to Downloads. A web page can't create the folder by itself, and only Chrome and Edge have this feature; the browser may ask for permission again after the page is reopened.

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

You can change these numbers in **Settings**: click **⚙ Settings**, the only item in the menu on the left. Manager email addresses, your saved job → manager rules (under "Remembered job → manager", with a **forget** link), statuses you added (marked "added by you", with **remove**), remembered status spellings and the email sign-off are there too. Click **← Back** to return.

"Exactly 7 days" is **not** stuck; 8 days is.

A candidate who isn't finished is **also stuck** when they have **no usable status date** (decision 64) or **no status**, because nobody can tell how long they have waited. The tool never makes up a number of days. A missing email, a missing name or an odd score doesn't make anyone stuck: a candidate within the time limit stays on track, and the email asks for the detail (decision 72).

The export doesn't show calls or interview dates. So "stuck" means *the record hasn't moved*, which is a prompt to check, not proof that nobody called.

### What the tool tells you about messy files

- **Missing hiring manager:** listed in step 2 (Hiring managers) until you assign someone; until then the candidate is in no email. Your choice never changes the export file.
- **Missing, unreadable or future date, or a date more than a year old** (such as a system default like 1/1/1970): the candidate counts as **stuck** and the hiring manager is asked for the date, unless you type it in **Please check** (step 1). The email says "No date on file" or "Check date: …". The tool never guesses a number of days.
- **Different date formats:** `2026-11-12`, `11/12/2026`, `12 Nov 2026` and `Nov 12, 2026` all work. Dates with slashes are read month-first (US style), and the tool checks the whole file:
  - The **majority** decides: if more dates only work month-first (like `11/25/2026`) than day-first, the file is read month-first (US style); if at least 3 dates only work day-first (like `25/11/2026`) and they are the majority, it is read day-first (UK style). Dates with a time (`25/11/2026 14:00`) count too. Dates that could be read either way (like `11/12/2026`) follow the majority, with a note on the candidate when the file also has dates written the other way.
  - With **no majority** (a tie, only 1 or 2 day-first dates, or no date that shows the format at all), dates that could be read either way are **not guessed**: they are listed in **Please check** under "no clear status date". Pick **I'll fill it in now** to click the right reading; otherwise the candidate counts as stuck and the manager is asked.
  - A file that is all one style is simply read that way (a day-first file says so, and marks dates that could have been read either way).
  - A date that can only be one date is always read that way: `27/11/2026` is 27 Nov 2026 (there is no month 27), with a note on the candidate.
- **Duplicate rows:** identical rows for the same person and job are merged, and the page says so.
- **People sharing an email:** rows are only treated as the same application when the email, job **and name** all match. Two different people on one family email (or on `n/a`) are kept separate and flagged "check they really are different candidates". An address that isn't valid (`not-an-email`) is kept so you can correct it, but never used to join rows or connect people.
- **Placeholders:** values such as `N/A`, `TBD`, `-`, `none` or `Unassigned` are treated as blank (no manager, no email), never as a real person. The page says how many it found.
- **Missing or broken details:** a candidate with no status, no email address, an email that isn't one (`not-an-email`), no name, or a score below 0 or above 100 is listed in **Please check**. Left as it is, the hiring manager is asked for the detail (with no status, the candidate also counts as stuck); or you type the right value or tick **Keep as is**. Finished candidates (rejected, hired...) are not checked.
- **Capital letters:** when the same manager, job or name is written in different ways ("chris morgan" / "Chris Morgan", "plumber" / "Plumber"), the properly capitalised one is shown, so the email says "Hi Chris,".
- **Damaged rows:** a row with too many values (usually an unquoted comma, e.g. `Smith, Joe`) or missing required values goes to **Please check**, where you can correct its values (Edit this row). Until then its hiring manager is not trusted, so a shifted column can never create a fake manager.
- **Line breaks inside a value** (typed with Alt+Enter, e.g. a name on two lines): if the row is otherwise sound (the quote is closed and it has one value per column), the line break is read as a space and the page notes it.
- **Extra empty value at the end of every row:** some exports end each row with a comma that the column headings don't have. When nearly every row does this, the empty values are ignored and the upload log says so. A row with even more values than that (an unquoted comma in a name) still goes to review.
- **Quote marks:** a quote inside a name (`Pipe 5" Guy`) is just text. A value in quotes that runs over two lines, such as a note typed with Alt+Enter in Excel, is read as part of its row and counted in the line check. A quote that opens and never closes can run several lines together; the tool counts those lines, warns you, and sends that row to review.
- **Finished statuses:** Rejected, Hired and Withdrawn count as finished (never stuck). You can add others, such as "On Hold", in **⚙ Settings**. A status one or two letters off a known one is corrected by the tool (step 6 above). Any other unknown status goes to **Please check**, where you can change it to a known status (the spelling is remembered) or keep it as a new status with its own day limit.
- **Files saved by Excel on Windows** (not UTF-8) are read correctly, so names like José keep their accents.
- **Same person, two jobs:** each job is checked separately. The email names the other job, who manages it and where it stands, e.g. "Also applied for Office Assistant (Dana Wu · Assessment Completed, 5 days)", so managers can coordinate.
- **People on more than one row** (several jobs, duplicated rows, or rows that disagree): the summary says how many there are, and **Review or delete rows** opens them all, with every row per person and a **Keep / Delete** switch. Deleting can be undone there. Where rows disagree, **Change** under "What the tool assumed for you" opens **Clashing details**.
- **Two different rows for the same person and job:** the tool uses the furthest-along status (then the latest date), lists it under "What the tool assumed for you", and the email asks the manager to check (step 6 above). A later active row after a finished one wins, and rows with different hiring managers wait for you. Before 14 Dec a status that went *backwards* was held for a check instead; **Hold back until I check** under Clashing details still does that.
- **Columns in a different order, or extra columns:** fine. Columns are found by their heading, and unknown columns are listed as ignored.
- **Missing column:** if Candidate Name, Status or Status Date is missing, the page says exactly which one.
- **Empty file / headings only:** you get a clear message instead of an error.
- **Big files:** 12,000 rows take well under a second to process. In the Fix missing details window, every candidate is listed (nothing is cut off). A **Find a candidate** box narrows long tables, and **Same date for every blank box** fills every blank date in view at once.

The window's summary always shows a line like *"Every line of the file is accounted for: 47 lines → 47 candidate rows → 44 applications…"*. It is checked against the actual lines in the file, so if a stray quote mark runs lines together, the line says so in amber. Extra lines inside a quoted value (such as a note over two lines) are counted too, and named as such.

### Where your settings are kept

Manager email addresses, remembered job → manager choices, changed thresholds, the PDF folder and the tour switch are saved **in this browser on this computer**. If you switch computer or browser, or clear browsing data, you'll need to type them again.

---

## For reviewers: running and checking it

**Requirements:** a modern browser (see [Who tested it where](#who-tested-it-where)). To run the automated tests you also need [Node.js](https://nodejs.org) 18 or newer and a copy of the code (on GitHub, **Code → Download ZIP**, or the submission zip). There are no packages to install.

```
# open the tool
https://edison0987.github.io/Pulse/

# run the automated tests in the downloaded folder (119 tests in 9 files, about 1 second)
npm test                       (or: node --test tests/core.test.js tests/qa-regressions.test.js tests/export.test.js tests/qa-round3-fixes.test.js tests/attention.test.js tests/guesses.test.js tests/undated.test.js tests/ask-manager.test.js tests/qa-round5-fixes.test.js)

# make a large test file (data/large-12000.csv) to try in the page
node tests/make-large-file.js 12000
```

### Test files

Download a file from GitHub (open it, then **Download raw file**) and drop it on the page. To see the same numbers as the tests and screenshots, set the report date to **1 Dec 2026**.

| File | What it is |
|---|---|
| [data/sample.csv](data/sample.csv) | The sample export from the brief (47 rows) |
| [data/owner-tests/30-records-no-hiring-managers.csv](data/owner-tests/30-records-no-hiring-managers.csv) | Product owner's test: 30 candidates, none with a hiring manager, dates written several ways, some missing |
| [data/owner-tests/messy-100-records.csv](data/owner-tests/messy-100-records.csv) | Product owner's messy test (100 rows): columns in another order, an extra "Export Notes" column, dates written many ways, impossible dates (11/31/2026, 2026-02-29), missing or broken emails, a missing name and status, "N/A" and "Unassigned" managers, scores of 101 and -5, a name over two lines |
| [data/owner-tests/messy-100-records-redownload.csv](data/owner-tests/messy-100-records-redownload.csv) | The same 100 rows as downloaded again, with extra spaces around some values (" chris morgan ", " new CANDIDATE ") |
| [tests/fixtures/messy.csv](tests/fixtures/messy.csv) | The development agent's small messy file (27 rows), used by the automated tests |
| [data/large-12000.csv](data/large-12000.csv) | 12,000 made-up rows, to check speed |

The product owner's files are used as they were made; the tool reads all three without errors (checked in Node, 14 Dec). The other files under `tests/fixtures/` and `qa/` are the agents' test files.

### Who tested it where

It was built and tested in Chrome on Windows. The product owner also ran Pulse by hand in Chrome on **Windows** and on a **MacBook** (16 Dec), and an **earlier version** in **Microsoft Edge on Windows** (14 Dec, before the 3-step window); see [Evidence](#evidence). Firefox and Safari have not been tested. All automated and QA browser checks used Chrome.

### Files

| Path | What it is |
|---|---|
| `HOW-TO-RUN.md` | One-page guide for reviewers: run it online or from the folder, test files, tests |
| `index.html` | The page the office manager opens |
| `src/core.js` | All the rules: CSV reading, column matching, dates, duplicates, "stuck" decisions, email text. No browser code, so it is tested directly |
| `src/app.js` | Page behaviour: file upload, the Fix missing details window, the guided tour, settings, sending |
| `tests/core.test.js` | Automated tests (sample, messy file, edge cases, 12,000 rows) |
| `tests/attention.test.js` | Tests for the later changes: the date rule (majority, dates read either way), "Needs your attention" answers (picked dates, "date is correct", remembered spellings, new statuses, corrected rows, typed-in emails, names and scores), line breaks in a name, capital letters, managers with only finished candidates, and the per-manager counts |
| `tests/fixtures/` | Test files: messy, empty, header-only, missing column, semicolon, plus the QA cases: `stray-quote.csv`, `day-first.csv`, `windows-1252.csv`, `qa-mix.csv` (placeholders, shared email, comma in a name, 1970 date, Hired/Withdrawn/On Hold) |
| `tests/guesses.test.js` | Tests for the tool's guesses (§41): furthest step for rows that disagree, "Hold back", status typos, Undo, the note in the email |
| `tests/undated.test.js` | Tests for "no status date means stuck" (§51): who counts, the order, what the email says |
| `tests/ask-manager.test.js` | Tests for details left to the hiring manager (§55): who counts as stuck, what the email asks |
| `tests/qa-round5-fixes.test.js` | Tests for the fixes from QA round 5 and its rechecks (§57–60) |
| `tests/browser/` | Five scripts that check the window in real Chrome (109 checks; run by hand, not part of `npm test`) |
| `tests/qa-regressions.test.js` | One test per finding from the independent QA review |
| `src/export.js` | The email picture, the PDF and the ready email file |
| `tests/export.test.js` | Tests for the PDF, the picture's 40-row limit and the ready email file |
| `tests/qa-round3-fixes.test.js` | Tests for the five fixes from QA round 3 (written by the QA agent) |
| `qa/` | The independent QA agent's test plans, scripts, results and reports (rounds 1–5). `qa/round5/second/` is by a second QA agent, who also rechecked the fixes |
| `docs/` | Submission notes: known limitations, decision log (who decided what, and why), submission checklist, draft note, and the hand-offs for QA rounds 3 and 5 |
| `logs/` | The full agent session logs (development, two QA agents, documentation). Edited for privacy only: the owner’s email address and account ids are hidden, and a list of commands from the owner's other projects is removed (see `logs/README.md`) |
| `data/owner-tests/` | The product owner's own test files (see [Test files](#test-files)) |
| `tests/make-large-file.js` | Generates large fake exports |
| `evidence/` | Test output and screenshots. `evidence/pulse/` shows the current version; the rest are earlier versions, kept as a record (see [Evidence](#evidence)) |
| `rules.md` | The definition of "stuck", written **before** building. Sections 3, 4, 5 and 7 were updated on 15 Dec for later decisions (64 and 70–77); the original is in the git history ([commit 5bc093d](https://github.com/Edison0987/Pulse/blob/5bc093d/rules.md)) |
| `done.md` | The definition of "done", revised on 14 Dec as targets for the next version. The original, written before building, is in the git history ([commit 5bc093d](https://github.com/Edison0987/Pulse/blob/5bc093d/done.md)) |
| `decisions.md` | What changed from those, and why, after looking at the data |
| `CHANGELOG.md` | Every change in the order it was made, with how each was checked |

### Evidence

`evidence/test-output.txt` is the full test run.

#### Pulse now: 3 steps and the interactive guide

Screenshots of the current version, taken on 16 Dec 2026 (about 14:40) in headless Chrome with the report date set to 1 Dec 2026. All of them are in [evidence/pulse/](evidence/pulse/), and the [Word guide](docs/How-to-run-Pulse.docx) uses most of them. They show the version that is online (CHANGELOG §66).

| Screenshot | Shows | File used |
|---|---|---|
| [`01-guide-start.png`](evidence/pulse/01-guide-start.png) | The start page with step 1 of the interactive guide | `data/sample.csv` |
| [`02-guide-in-window.png`](evidence/pulse/02-guide-in-window.png) | The guide inside the window, explaining Please check | `data/sample.csv` |
| [`03-upload-log.png`](evidence/pulse/03-upload-log.png) | The upload log: what the tool found in the file | `data/sample.csv` |
| [`04-step1-please-check.png`](evidence/pulse/04-step1-please-check.png) | **Step 1, Please check:** who fills in what is missing | `data/sample.csv` |
| [`05-step1-fill-in.png`](evidence/pulse/05-step1-fill-in.png) | Step 1 after "I'll fill them in now": a box for each candidate | `data/sample.csv` |
| [`06-step2-hiring-managers.png`](evidence/pulse/06-step2-hiring-managers.png) | **Step 2, Hiring managers:** candidates with no manager, grouped by job | `data/sample.csv` |
| [`07-step2-email-addresses.png`](evidence/pulse/07-step2-email-addresses.png) | Step 2, further down: the managers' email addresses (made up) | `data/sample.csv` |
| [`08-summary.png`](evidence/pulse/08-summary.png) | The summary: this week's numbers, the red bar, and each manager's count from file to email | `data/sample.csv` |
| [`09-summary-assumed.png`](evidence/pulse/09-summary-assumed.png) | The summary, further down: what the tool assumed for you | `data/sample.csv` |
| [`10-step3-send-email.png`](evidence/pulse/10-step3-send-email.png) | **Step 3, Send emails:** the email for Dana Wu | `data/sample.csv` |
| [`11-send-with.png`](evidence/pulse/11-send-with.png) | Choosing the email app | `data/sample.csv` |
| [`12-pdf-folder.png`](evidence/pulse/12-pdf-folder.png) | Choosing a folder for the PDFs | `data/sample.csv` |
| [`13-gmail-steps.png`](evidence/pulse/13-gmail-steps.png) | The steps to finish the email in Gmail | `data/sample.csv` |
| [`14-completed.png`](evidence/pulse/14-completed.png) | The last screen: "You have completed the process" | `data/sample.csv` |
| [`15-continue-later.png`](evidence/pulse/15-continue-later.png) | The page after Finish later, with Continue | `data/sample.csv` |
| [`20-messy-upload-log.png`](evidence/pulse/20-messy-upload-log.png) | The upload log for a messy file | `tests/fixtures/messy.csv` |
| [`21-messy-please-check.png`](evidence/pulse/21-messy-please-check.png) | Step 1 on a messy file | `tests/fixtures/messy.csv` |
| [`22-messy-only-you-can-fix.png`](evidence/pulse/22-messy-only-you-can-fix.png) | Step 1: what only the office can fix, in red groups (a damaged row, an unknown status, possible duplicates with no email) | `tests/fixtures/messy.csv` |
| [`23-messy-clashing-details.png`](evidence/pulse/23-messy-clashing-details.png) | Clashing details, opened from Change on the summary | `messy-100-records.csv` |
| [`24-messy-email-requests.png`](evidence/pulse/24-messy-email-requests.png) | An email that asks the manager for missing details | `messy-100-records.csv` |
| [`25-messy-groups.png`](evidence/pulse/25-messy-groups.png) | Step 1, "I'll fill it in now" for everything: boxes grouped by what is missing | `messy-100-records.csv` |
| [`26-mistake-shown.png`](evidence/pulse/26-mistake-shown.png) | A date after the report date: Pulse goes to the box and names the candidate | `messy-100-records.csv` |
| [`30-settings.png`](evidence/pulse/30-settings.png) | Settings | — |

**Screen recordings of Pulse** (Loom), made by the owner on 16 Dec. The links are in the submission email.

| Recording | What it shows |
|---|---|
| Timed run, Windows | `data/sample.csv`, from upload to the last email prepared in Gmail: **2 minutes 30 seconds**, while explaining each step |
| Timed run, MacBook (Chrome) | A messy file, the same way: **3 minutes 41 seconds**. It also introduces the interactive guide and the 3 steps |
| Settings | What the office manager can change |

The times are the owner's, from a timer that started at the upload. The owner knows the tool, so this is not the first-time user test in [done.md](done.md). All three were recorded shortly before the last fixes to Please check (CHANGELOG §66).

#### Earlier versions (up to 14 Dec): kept as a record

Everything below shows the tool **before Pulse**: it was called Stuck Candidates, had no guide, and the window had up to 10 steps. It is kept to show how the tool developed.

**Screen recordings of version 1** (Loom), made by the owner on 13 and 14 Dec, before the 3-step window. They show the 10-step version or an earlier one. The agents did not check everything they show. The links are in the submission email.

| Topic | Recordings |
|---|---|
| Testing the tool | 3 parts |
| Messy file | 4 parts |
| Checking each email against the raw data | 2 parts |
| On a MacBook (Chrome) | 2 parts |
| On Windows, in Microsoft Edge | 1 |
| Demo of the finished version 1 | 1 |

**Older screenshots:** taken by loading the real `index.html` in headless Chrome and dropping each file onto it. The `JS ERRORS: []` line at the top of each was added by the test harness and confirms the page threw no errors. None of these pictures shows the current version. Where the tool's name is visible, it is the old one, Stuck Candidates. Since **14–15 Dec** the fix window has 3 steps (Please check, Hiring managers, Send emails) instead of 10, the tool makes some guesses, there is a guided tour, the page shows only the upload area and the report date, and candidates with no usable date or status count as stuck (CHANGELOG §41–66). The current screens are in the table above. Each picture below shows the page as it was on the day it was taken (the "Taken" column), and the page kept changing after that. Pictures taken before **13 Dec, about 11:00** show the old names "Needs a human check" (now **Needs your attention**) and "No hiring manager" (now **No managers assigned**), and Send emails as step 8. Pictures taken before **13 Dec, 23:49** number the steps one lower than now, because **Missing emails & names** then became step 1: "Needs your attention" was step 8 (now step 9) and Send emails step 9 (now step 10). Pictures taken before **12 Dec, 20:04** also show the old step names, such as "Rows that disagree" (now **Clashing details**). They are kept as a record of each change; the CHANGELOG section in brackets says what changed.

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
| `send-emails-step.png` | 13 Dec 00:10 | The Send emails step (then step 8; step 3 since §41): one manager at a time, marked Sent ✓ after Send with Gmail (§23) |
| `fix-summary-dashboard.png` | 13 Dec 01:34 | The fix-window summary: this week's result boxes (with the changes counted in) above the table of changes (§24) |
| `needs-attention-step.png` | 13 Dec 10:57 | Needs your attention (then step 8; part of Please check since §41): dates to pick or correct, and next steps (from `tests/fixtures/attention.csv`) (§27) |
| `finished-manager-card.png` | 13 Dec 10:58 | A manager whose candidates are all finished: no email, but shown on the page (§27) |
| `fix-status-and-row.png` | 13 Dec 11:17 | Needs your attention (then step 8): an unknown status kept as a new status, a damaged row being corrected, and "Did you mean…?" for a typo (§28) |
| `gmail-guide.png` | 13 Dec 12:04 | The steps shown on the right while Gmail is open on the left, with both Ctrl + V and ⌘ + V (§27, §29) |
| `needs-attention-back.png` | 13 Dec 12:27 | Needs your attention (then step 8) after saving and going back: fixed rows marked ✓, with the answers still there to change (§30) |
| `summary-per-manager.png` | 13 Dec 15:51 | The summary's per-manager count (file → removed → combined → moved → finished / being checked / on track / stuck) and the hiring-manager column with the manager filter (§31) |
| `send-step-per-manager.png` | 14 Dec 15:35 | The Send emails step with "From the file to this email" opened: the manager's count and each row not in the stuck list, grouped by reason in the order of the count line, with its spreadsheet row number (§33, §39) |
| `needs-attention-details.png` | 13 Dec 22:36 | Needs your attention (then step 8) on the product owner's messy file: a broken email, a score of 101 and a missing email, each with a box to type the right value or "Keep as is" (§34) |
| `fix-step1-details.png` | 13 Dec 23:49 | Fix missing details, step 1 "Missing emails & names" on the product owner's messy file: the nameless row, a broken email and Bea Lake's missing email, each with a box, "Keep as is" and (no name) "Remove this row"; the steps numbered 1 to 10 (§37) |
